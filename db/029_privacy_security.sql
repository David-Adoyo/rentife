-- Stage 13: privacy and security hardening (masterplan §13).
--  1. Known devices → "new sign-in" emails.
--  2. Data subject requests (access, correction, deletion) handled by Rentife staff in the admin console.
--     Rentife is the processor for tenant data; requests are logged against the landlord's organisation.

-- ── 1. Known devices ────────────────────────────────────────────────────────────────────────
create table if not exists public.known_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  label text not null default '' check (char_length(label) <= 120),   -- e.g. "Chrome on Android" (no IP stored)
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (user_id, device_hash)
);
alter table public.known_devices enable row level security;
alter table public.known_devices force row level security;
revoke all on public.known_devices from anon, public, authenticated;
grant select, delete on public.known_devices to authenticated;
drop policy if exists kd_own on public.known_devices;
create policy kd_own on public.known_devices for all to authenticated using (user_id = auth.uid());

-- Returns true when this device is new for a user who already had another device (so the first sign-in ever
-- doesn't send an alert). Called by the server right after a successful sign-in, as that user.
create or replace function public.note_device(p_hash text, p_label text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_known boolean; v_any boolean;
begin
  if auth.uid() is null then raise exception 'Not allowed'; end if;
  select exists (select 1 from public.known_devices where user_id = auth.uid() and device_hash = p_hash) into v_known;
  select exists (select 1 from public.known_devices where user_id = auth.uid()) into v_any;
  insert into public.known_devices (user_id, device_hash, label) values (auth.uid(), p_hash, left(coalesce(p_label, ''), 120))
  on conflict (user_id, device_hash) do update set last_seen = now();
  return not v_known and v_any;
end $$;
revoke all on function public.note_device(text, text) from public, anon;
grant execute on function public.note_device(text, text) to authenticated;

-- ── 2. Data subject requests ───────────────────────────────────────────────────────────────
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('access', 'correction', 'deletion')),
  received_via text not null default '' check (char_length(received_via) <= 200),
  status text not null default 'open' check (status in ('open', 'completed', 'refused')),
  outcome text not null default '' check (char_length(outcome) <= 1000),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table public.privacy_requests enable row level security;
alter table public.privacy_requests force row level security;
revoke all on public.privacy_requests from anon, public, authenticated;
grant select, insert, update on public.privacy_requests to rentife_admin_app;
drop policy if exists admin_all on public.privacy_requests;
create policy admin_all on public.privacy_requests for all to rentife_admin_app using (true) with check (true);
grant select on public.tenants to rentife_admin_app;
drop policy if exists admin_read on public.tenants;
create policy admin_read on public.tenants for select to rentife_admin_app using (true);

-- Access request: everything Rentife holds about one tenant, as JSON (staff download it and send it via the landlord).
create or replace function public.privacy_export(p_tenant uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if session_user <> 'rentife_admin_app' and not (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') then raise exception 'Not allowed'; end if;
  select jsonb_build_object(
    'tenant', to_jsonb(t) - 'org_id',
    'tenancies', coalesce((select jsonb_agg(jsonb_build_object('unit', u.unit_code, 'start_date', te.start_date, 'end_date', te.end_date, 'status', te.status, 'rent', te.rent_amount))
       from public.tenancies te join public.units u on u.id = te.unit_id where te.tenant_id = t.id), '[]'),
    'statement', coalesce((select jsonb_agg(jsonb_build_object('date', l.effective_date, 'kind', l.kind, 'description', l.description, 'debit', l.debit, 'credit', l.credit) order by l.effective_date, l.id)
       from public.ledger_entries l join public.tenancies te on te.id = l.tenancy_id where te.tenant_id = t.id), '[]'),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('reference', p.provider_ref, 'amount', p.amount, 'paid_at', p.paid_at, 'payer_name', p.payer_name, 'phone_last3', p.msisdn_last3))
       from public.payments p join public.tenancies te on te.id = p.matched_tenancy_id where te.tenant_id = t.id), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('created_at', m.created_at, 'channel', m.channel, 'kind', m.kind, 'status', m.status, 'body', m.body) order by m.created_at)
       from public.message_outbox m where m.tenant_id = t.id), '[]'),
    'repairs', coalesce((select jsonb_agg(jsonb_build_object('number', k.number, 'title', k.title, 'description', k.description, 'status', k.status, 'created_at', k.created_at))
       from public.tickets k join public.tenancies te on te.id = k.tenancy_id where te.tenant_id = t.id), '[]'),
    'exported_at', now())
  into v from public.tenants t where t.id = p_tenant;
  if v is null then raise exception 'Tenant not found'; end if;
  return v;
end $$;

-- Deletion request: erase personal details where lawful. Refused while the tenant still has a live tenancy or owes
-- money. Rent, payment and receipt records stay (landlords must keep financial records for tax), but the name,
-- phones, email, ID digits, guarantor and message texts are removed and the tenant is archived.
create or replace function public.privacy_erase(p_tenant uuid, p_request uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t public.tenants; v_live int; v_owed bigint;
begin
  if session_user <> 'rentife_admin_app' and not (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') then raise exception 'Not allowed'; end if;
  select * into t from public.tenants where id = p_tenant for update;
  if t.id is null then raise exception 'Tenant not found'; end if;
  select count(*) into v_live from public.tenancies where tenant_id = p_tenant and status in ('active', 'notice');
  select coalesce(sum(greatest(b.balance, 0)), 0) into v_owed from public.tenancy_balances b join public.tenancies te on te.id = b.tenancy_id where te.tenant_id = p_tenant;
  if v_live > 0 then raise exception 'This tenant still has a live tenancy. Erase after they move out.'; end if;
  if v_owed > 0 then raise exception 'This tenant still owes KSh %. Settle or write off the balance first.', v_owed / 100; end if;
  update public.tenants set full_name = 'Erased tenant', phones = '{}', email = null, national_id_last4 = null, guarantor_name = '', guarantor_phone = null,
    consent_sms = false, consent_whatsapp = false, archived_at = coalesce(archived_at, now()), updated_at = now() where id = p_tenant;
  update public.message_outbox set body = '[erased]', vars = '{}' where tenant_id = p_tenant;
  delete from public.portal_otps where tenant_id = p_tenant;
  delete from public.payer_links where tenancy_id in (select id from public.tenancies where tenant_id = p_tenant);
  if p_request is not null then
    update public.privacy_requests set status = 'completed', completed_at = now(), outcome = 'Personal details erased; financial records kept as required by law.' where id = p_request;
  end if;
  return 'erased';
end $$;
revoke all on function public.privacy_export(uuid), public.privacy_erase(uuid, uuid) from public, anon, authenticated;
grant execute on function public.privacy_export(uuid), public.privacy_erase(uuid, uuid) to rentife_admin_app;
