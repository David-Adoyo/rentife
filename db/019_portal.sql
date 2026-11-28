-- Stage 8: tenant portal, STK Push and Ratiba (masterplan §10.1, §7.2, §7.13, §7.14).
-- Tenants have no Supabase account. The portal server verifies a signed link or an SMS code, then acts for
-- exactly that tenant through the functions below (service roles only; never callable from a browser).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ticket-photos', 'ticket-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

-- One-time sign-in codes by SMS: hashed, 10 minutes, 5 tries, at most 3 per phone per hour.
create table if not exists public.portal_otps (
  id bigint generated always as identity primary key,
  phone_hash text not null,
  code_hash text not null,
  tenant_id uuid references public.tenants(id) on delete cascade,
  expires_at timestamptz not null,
  attempts int not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists portal_otps_phone on public.portal_otps (phone_hash, created_at desc);

create table if not exists public.stk_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenancy_id uuid not null references public.tenancies(id),
  integration_id uuid references public.payment_integrations(id) on delete set null,
  amount bigint not null check (amount > 0),
  msisdn_last3 text,
  checkout_request_id text unique,
  merchant_request_id text,
  initiated_by text not null check (initiated_by in ('tenant', 'landlord', 'reminder')),
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'cancelled', 'timeout')),
  result_code int,
  result_desc text,
  payment_id uuid references public.payments(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists stk_pending on public.stk_requests (created_at) where status = 'pending';

create table if not exists public.ratiba_mandates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenancy_id uuid not null references public.tenancies(id),
  amount bigint not null check (amount > 0),
  frequency text not null default 'monthly' check (frequency in ('monthly')),
  start_date date not null,
  end_date date,
  standing_order_ref text,
  status text not null default 'requested' check (status in ('requested', 'active', 'failed', 'cancelled')),
  result_desc text,
  created_at timestamptz not null default now()
);

-- Repair requests (Stage 9 adds assignment, statuses and costs).
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  number int not null,
  property_id uuid not null,
  unit_id uuid,
  tenancy_id uuid references public.tenancies(id),
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  photo_paths text[] not null default '{}',
  source text not null default 'portal' check (source in ('portal', 'whatsapp', 'caretaker', 'manager')),
  status text not null default 'new' check (status in ('new', 'assigned', 'in_progress', 'awaiting_tenant', 'done', 'cancelled')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'urgent')),
  assigned_to uuid,
  vendor_id uuid,
  cost bigint,
  after_photo_paths text[] not null default '{}',
  tenant_confirmed_at timestamptz,
  reopened_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (org_id, number),
  foreign key (property_id, org_id) references public.properties(id, org_id) on delete cascade
);
create table if not exists public.ticket_counters (org_id uuid primary key, last int not null);

-- Rent history letters: issued from the portal, verifiable at /v/<code>.
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenancy_id uuid not null references public.tenancies(id),
  kind text not null default 'rent_history' check (kind in ('rent_history')),
  verify_code text not null unique check (verify_code ~ '^[A-Z2-9]{8}$'),
  summary jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.tenancies add column if not exists notice_given_at timestamptz;

do $$
declare t text;
begin
  foreach t in array array['portal_otps', 'stk_requests', 'ratiba_mandates', 'tickets', 'ticket_counters', 'letters'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
  end loop;
end $$;
grant select on public.stk_requests, public.ratiba_mandates, public.tickets, public.letters to authenticated;
drop policy if exists stk_select on public.stk_requests;
create policy stk_select on public.stk_requests for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
drop policy if exists rm_select on public.ratiba_mandates;
create policy rm_select on public.ratiba_mandates for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
drop policy if exists lt_select on public.letters;
create policy lt_select on public.letters for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
-- Tickets: everyone in the organisation who can see the property (caretakers included: they fix things).
drop policy if exists tk_select on public.tickets;
create policy tk_select on public.tickets for select to authenticated using (app.can_see_property(org_id, property_id));

-- ── Portal functions (called by the portal server as rentife_jobs after verifying the tenant) ─────
create or replace function app.next_ticket_number(p_org uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into public.ticket_counters (org_id, last) values (p_org, 1)
  on conflict (org_id) do update set last = public.ticket_counters.last + 1 returning last into v;
  return v;
end $$;

create or replace function public.portal_otp_issue(p_phone_hash text, p_code_hash text, p_tenant uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  if (select count(*) from public.portal_otps where phone_hash = p_phone_hash and created_at > now() - interval '1 hour') >= 3 then return false; end if;
  insert into public.portal_otps (phone_hash, code_hash, tenant_id, expires_at) values (p_phone_hash, p_code_hash, p_tenant, now() + interval '10 minutes');
  return true;
end $$;

-- Returns the tenant id when the code is right; counts attempts; a code works once.
create or replace function public.portal_otp_verify(p_phone_hash text, p_code_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.portal_otps;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select * into o from public.portal_otps where phone_hash = p_phone_hash and used_at is null and expires_at > now() order by id desc limit 1 for update; -- newest code only
  if o.id is null or o.attempts >= 5 then return null; end if;
  if o.code_hash <> p_code_hash then update public.portal_otps set attempts = attempts + 1 where id = o.id; return null; end if;
  update public.portal_otps set used_at = now() where id = o.id;
  return o.tenant_id;
end $$;

create or replace function public.portal_update_details(p_tenant uuid, p_lang text, p_whatsapp boolean, p_sms boolean, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.tenants set preferred_language = p_lang::public.lang, consent_whatsapp = p_whatsapp, consent_sms = p_sms,
         email = nullif(trim(coalesce(p_email, '')), ''), updated_at = now()
  where id = p_tenant;
  insert into public.audit_log (org_id, actor, action, entity, entity_id, after)
  select org_id, null, 'tenant_updated_own_details', 'tenants', id, jsonb_build_object('lang', p_lang, 'whatsapp', p_whatsapp, 'sms', p_sms, 'at', now()) from public.tenants where id = p_tenant;
end $$;

create or replace function public.portal_give_notice(p_tenant uuid, p_tenancy uuid, p_end date) returns void
language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select te.*, u.unit_code into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy and te.tenant_id = p_tenant;
  if t.id is null then raise exception 'Not found'; end if;
  if t.status <> 'active' then raise exception 'Notice has already been given'; end if;
  if p_end < (now() at time zone 'Africa/Nairobi')::date then raise exception 'Choose a date in the future'; end if;
  update public.tenancies set status = 'notice', end_date = p_end, notice_given_at = now() where id = p_tenancy;
  insert into public.message_outbox (org_id, kind, audience, template, vars, dedupe_key)
  values (t.org_id, 'alert', 'landlord', 'notice_broadcast', jsonb_build_object('property', t.unit_code, 'message', 'Tenant gave notice to vacate on ' || to_char(p_end, 'DD Mon YYYY') || '.'), 'vacate:' || p_tenancy);
end $$;

create or replace function public.portal_accept_plan(p_tenant uuid, p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.payment_plans p set status = 'active', accepted_at = now()
  from public.tenancies t where p.id = p_plan and t.id = p.tenancy_id and t.tenant_id = p_tenant and p.status = 'proposed';
  if not found then raise exception 'Plan not found'; end if;
end $$;

create or replace function public.portal_report_problem(p_tenant uuid, p_tenancy uuid, p_title text, p_text text, p_photos text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare t record; v int;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select te.org_id, te.unit_id, u.property_id into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy and te.tenant_id = p_tenant;
  if t.org_id is null then raise exception 'Not found'; end if;
  if (select count(*) from public.tickets where tenancy_id = p_tenancy and created_at > now() - interval '1 day') >= 5 then raise exception 'Too many requests today. Please call your landlord.'; end if;
  v := app.next_ticket_number(t.org_id);
  insert into public.tickets (org_id, number, property_id, unit_id, tenancy_id, title, description, photo_paths, source)
  values (t.org_id, v, t.property_id, t.unit_id, p_tenancy, trim(p_title), trim(coalesce(p_text, '')), coalesce(p_photos, '{}'), 'portal');
  return v;
end $$;

create or replace function public.portal_issue_letter(p_tenant uuid, p_tenancy uuid, p_summary jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare t record; v text;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select org_id into t from public.tenancies where id = p_tenancy and tenant_id = p_tenant;
  if t.org_id is null then raise exception 'Not found'; end if;
  loop v := app.verify_code(); exit when not exists (select 1 from public.letters where verify_code = v); end loop;
  insert into public.letters (org_id, tenancy_id, verify_code, summary) values (t.org_id, p_tenancy, v, p_summary);
  return v;
end $$;

-- Public letter check (/v/<code>): only what the letter itself states, plus validity.
create or replace function public.verify_letter(p_code text) returns table (issued date, tenant text, property text, summary jsonb)
language sql stable security definer set search_path = '' as $$
  select (l.created_at at time zone 'Africa/Nairobi')::date, tn.full_name, p.name, l.summary
  from public.letters l join public.tenancies t on t.id = l.tenancy_id join public.tenants tn on tn.id = t.tenant_id
  join public.units u on u.id = t.unit_id join public.properties p on p.id = u.property_id
  where l.verify_code = upper(trim(p_code))
$$;

-- ── STK Push records (payments service) ───────────────────────────────────────────────────
create or replace function public.stk_record(p_org uuid, p_tenancy uuid, p_integration uuid, p_amount bigint, p_last3 text,
                                             p_checkout text, p_merchant text, p_by text, p_status text, p_desc text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  insert into public.stk_requests (org_id, tenancy_id, integration_id, amount, msisdn_last3, checkout_request_id, merchant_request_id, initiated_by, status, result_desc)
  values (p_org, p_tenancy, p_integration, p_amount, p_last3, p_checkout, p_merchant, p_by, p_status, p_desc) returning id into v;
  return v;
end $$;

-- STK result: on success the payment is recorded (deduplicated with the C2B confirmation by M-Pesa receipt
-- number) and applied straight to the tenancy that was asked to pay.
create or replace function public.stk_result(p_checkout text, p_code int, p_desc text, p_receipt text, p_amount bigint, p_paid_at timestamptz,
                                             p_msisdn_hash text, p_last3 text, p_raw bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.stk_requests; v_pay uuid; v_status text;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  select * into s from public.stk_requests where checkout_request_id = p_checkout for update;
  if s.id is null or s.status <> 'pending' then return null; end if;
  v_status := case when p_code = 0 then 'succeeded' when p_code = 1032 then 'cancelled' when p_code = 1037 then 'timeout' else 'failed' end;
  if p_code = 0 and p_receipt is not null then
    insert into public.payments (org_id, integration_id, provider_ref, amount, msisdn_hash, msisdn_last3, paid_at, channel, raw_event_id, match_status)
    values (s.org_id, s.integration_id, upper(p_receipt), p_amount, p_msisdn_hash, p_last3, coalesce(p_paid_at, now()), 'stk', p_raw, 'pending')
    on conflict (org_id, provider_ref) do nothing returning id into v_pay;
    if v_pay is null then select id into v_pay from public.payments where org_id = s.org_id and provider_ref = upper(p_receipt); end if;
    if (select match_status from public.payments where id = v_pay) = 'pending' then
      perform app.apply_payment(v_pay, jsonb_build_array(jsonb_build_object('tenancy_id', s.tenancy_id, 'amount', p_amount)), 'auto_matched', 100, null);
    end if;
  end if;
  update public.stk_requests set status = v_status, result_code = p_code, result_desc = p_desc, payment_id = v_pay, updated_at = now() where id = s.id;
  return v_pay;
end $$;

create or replace function public.ratiba_record(p_org uuid, p_tenancy uuid, p_amount bigint, p_start date, p_ref text, p_status text, p_desc text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  insert into public.ratiba_mandates (org_id, tenancy_id, amount, start_date, standing_order_ref, status, result_desc)
  values (p_org, p_tenancy, p_amount, p_start, p_ref, p_status, p_desc) returning id into v;
  return v;
end $$;

revoke all on function public.portal_otp_issue, public.portal_otp_verify, public.portal_update_details, public.portal_give_notice, public.portal_accept_plan,
  public.portal_report_problem, public.portal_issue_letter, public.stk_record, public.stk_result, public.ratiba_record from public, anon, authenticated;
grant execute on function public.verify_letter(text) to anon, authenticated;
grant execute on function public.portal_otp_issue, public.portal_otp_verify, public.portal_update_details, public.portal_give_notice, public.portal_accept_plan,
  public.portal_report_problem, public.portal_issue_letter to rentife_jobs;
grant execute on function public.stk_record, public.stk_result, public.ratiba_record to rentife_payments;
do $$
declare t text;
begin
  foreach t in array array['portal_otps', 'stk_requests', 'ratiba_mandates', 'tickets', 'letters', 'statement_lines'] loop
    if t <> 'statement_lines' then
      execute format('drop policy if exists jobs_read on public.%I', t);
      execute format('create policy jobs_read on public.%I for select to rentife_jobs using (true)', t);
      execute format('drop policy if exists payments_read on public.%I', t);
      execute format('create policy payments_read on public.%I for select to rentife_payments using (true)', t);
    end if;
  end loop;
end $$;
grant select on public.portal_otps, public.stk_requests, public.ratiba_mandates, public.tickets, public.letters, public.statement_lines,
  public.invoices, public.invoice_lines, public.adjustments, public.payment_integrations to rentife_jobs;
grant select on public.stk_requests, public.ratiba_mandates to rentife_payments;
do $$
declare t text;
begin
  foreach t in array array['invoices', 'invoice_lines', 'adjustments', 'payment_integrations'] loop
    execute format('drop policy if exists jobs_read on public.%I', t);
    execute format('create policy jobs_read on public.%I for select to rentife_jobs using (true)', t);
  end loop;
end $$;
-- The portal server uploads repair photos and reads meter photos with the service connection to Storage.
