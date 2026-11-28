-- Stage 7: reminders and messaging (masterplan §7.5, §7.6, §7.13, §12).
-- Every tenant or landlord message is a row in message_outbox (rendered and sent by the job runner as
-- rentife_jobs). Deduplication by dedupe_key makes every job safe to re-run.

alter table public.message_outbox
  add column if not exists kind text not null default 'receipt' check (kind in ('receipt', 'reminder', 'reminder_manual', 'notice', 'plan', 'alert', 'welcome', 'portal_link', 'otp', 'other')),
  add column if not exists audience text not null default 'tenant' check (audience in ('tenant', 'landlord')),
  add column if not exists scheduled_for timestamptz not null default now(),
  add column if not exists dedupe_key text,
  add column if not exists body text,
  add column if not exists lang text,
  add column if not exists to_last3 text,
  add column if not exists cost_cents int,
  add column if not exists delivered_at timestamptz,
  add column if not exists attempts int not null default 0,
  add column if not exists notice_id uuid,
  add column if not exists plan_id uuid,
  add column if not exists created_by uuid default auth.uid();
alter table public.message_outbox drop constraint if exists message_outbox_status_check;
alter table public.message_outbox add constraint message_outbox_status_check
  check (status in ('queued', 'sending', 'sent', 'delivered', 'failed', 'no_provider', 'no_consent', 'simulated', 'skipped', 'cancelled'));
create unique index if not exists outbox_dedupe on public.message_outbox (org_id, dedupe_key) where dedupe_key is not null;
drop index if exists outbox_queued;
create index if not exists outbox_due on public.message_outbox (scheduled_for) where status = 'queued';
create index if not exists outbox_org on public.message_outbox (org_id, created_at desc);

-- Demo organisations never send real messages: their messages are marked "simulated".
alter table public.organisations add column if not exists is_demo boolean not null default false;
update public.organisations set is_demo = true where name like '%(demo)%';

-- Kenyan public holidays (national list, editable by Rentife staff). Eid and other gazetted one-off holidays
-- are added when the government announces them.
create table if not exists public.public_holidays (day date primary key, name text not null);
insert into public.public_holidays (day, name) values
  ('2026-01-01', 'New Year''s Day'), ('2026-04-03', 'Good Friday'), ('2026-04-06', 'Easter Monday'), ('2026-05-01', 'Labour Day'),
  ('2026-06-01', 'Madaraka Day'), ('2026-10-10', 'Mazingira Day'), ('2026-10-20', 'Mashujaa Day'), ('2026-12-12', 'Jamhuri Day'),
  ('2026-12-25', 'Christmas Day'), ('2026-12-26', 'Boxing Day'),
  ('2027-01-01', 'New Year''s Day'), ('2027-03-26', 'Good Friday'), ('2027-03-29', 'Easter Monday'), ('2027-05-01', 'Labour Day'),
  ('2027-06-01', 'Madaraka Day'), ('2027-10-10', 'Mazingira Day'), ('2027-10-20', 'Mashujaa Day'), ('2027-12-12', 'Jamhuri Day'),
  ('2027-12-25', 'Christmas Day'), ('2027-12-26', 'Boxing Day')
on conflict (day) do nothing;
alter table public.public_holidays enable row level security;
revoke all on public.public_holidays from anon, public;
grant select on public.public_holidays to authenticated;
drop policy if exists ph_select on public.public_holidays;
create policy ph_select on public.public_holidays for select to authenticated using (true);

-- Landlord-only summaries at T+14 and T+30 are offsets in reminder_rules (validated in the app).
alter table public.reminder_rules drop constraint if exists reminder_rules_offsets_check;

-- ── Payment plans (§7.6) ──────────────────────────────────────────────────────────────────
create table if not exists public.payment_plans (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  total bigint not null check (total > 0),
  status text not null default 'proposed' check (status in ('proposed', 'active', 'completed', 'missed', 'cancelled')),
  note text not null default '',
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create unique index if not exists one_open_plan on public.payment_plans (tenancy_id) where status in ('proposed', 'active');
create table if not exists public.plan_instalments (
  plan_id uuid not null references public.payment_plans(id) on delete cascade,
  n smallint not null,
  due_date date not null,
  amount bigint not null check (amount > 0),
  primary key (plan_id, n)
);

-- ── Notices (§7.13) ───────────────────────────────────────────────────────────────────────
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  property_id uuid,
  unit_ids uuid[],
  title text not null check (char_length(title) between 2 and 80),
  body_en text not null check (char_length(body_en) between 2 and 300),
  body_sw text not null default '' check (char_length(body_sw) <= 300),
  scheduled_for timestamptz not null default now(),
  recipients int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  foreign key (property_id, org_id) references public.properties(id, org_id) on delete cascade
);

do $$
declare t text;
begin
  foreach t in array array['payment_plans', 'plan_instalments', 'notices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
drop policy if exists pp_select on public.payment_plans;
create policy pp_select on public.payment_plans for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
drop policy if exists pi_select on public.plan_instalments;
create policy pi_select on public.plan_instalments for select to authenticated
  using (exists (select 1 from public.payment_plans p where p.id = plan_id and app.can_see_tenancy_money(p.tenancy_id)));
drop policy if exists nt_select on public.notices;
create policy nt_select on public.notices for select to authenticated using (app.has_role(org_id, array['owner', 'manager']::public.member_role[]));
-- Reminder settings: owners and managers may change them.
drop policy if exists rr_update on public.reminder_rules;
create policy rr_update on public.reminder_rules for update to authenticated using (app.has_role(org_id, array['owner', 'manager']::public.member_role[]));
drop policy if exists org_quiet_update on public.organisations;

-- ── Service identity for scheduled jobs ───────────────────────────────────────────────────
create or replace function app.is_jobs_service() returns boolean language sql stable as $$
  select session_user = 'rentife_jobs' or (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') $$;

-- Jobs: queue messages (deduplicated). Rows: [{org_id, tenancy_id?, tenant_id?, kind, audience, template, vars, scheduled_for, dedupe_key, plan_id?}]
create or replace function public.queue_messages(p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare r jsonb; n int := 0; v uuid;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, audience, template, vars, scheduled_for, dedupe_key, plan_id, created_by)
    values ((r ->> 'org_id')::uuid, nullif(r ->> 'tenancy_id', '')::uuid, nullif(r ->> 'tenant_id', '')::uuid, r ->> 'kind', coalesce(r ->> 'audience', 'tenant'),
            r ->> 'template', coalesce(r -> 'vars', '{}'), coalesce((r ->> 'scheduled_for')::timestamptz, now()), r ->> 'dedupe_key', nullif(r ->> 'plan_id', '')::uuid, null)
    on conflict (org_id, dedupe_key) where dedupe_key is not null do nothing
    returning id into v;
    if v is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- Jobs: claim due messages (locks them as "sending"; a crashed run's rows are retried after 10 minutes).
create or replace function public.claim_outbox(p_limit int) returns setof public.message_outbox
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  return query
  update public.message_outbox m set status = 'sending', attempts = m.attempts + 1
  where m.id in (select id from public.message_outbox
                 where (status = 'queued' and scheduled_for <= now()) or (status = 'sending' and scheduled_for <= now() - interval '10 minutes')
                 order by scheduled_for limit p_limit for update skip locked)
  returning m.*;
end $$;

create or replace function public.outbox_result(p_id uuid, p_status text, p_channel text, p_body text, p_lang text, p_last3 text,
                                                p_provider_ref text, p_cost int, p_error text, p_retry_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.message_outbox set
    status = case when p_retry_at is not null then 'queued' else p_status end,
    scheduled_for = coalesce(p_retry_at, scheduled_for),
    channel = coalesce(p_channel, channel), body = coalesce(p_body, body), lang = coalesce(p_lang, lang), to_last3 = coalesce(p_last3, to_last3),
    provider_ref = coalesce(p_provider_ref, provider_ref), cost_cents = coalesce(p_cost, cost_cents), error = p_error,
    sent_at = case when p_status in ('sent', 'simulated') and p_retry_at is null then now() else sent_at end
  where id = p_id;
end $$;

-- Delivery reports (Africa's Talking / WhatsApp) by provider message id.
create or replace function public.outbox_delivery(p_provider_ref text, p_status text, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.message_outbox set status = p_status, error = p_error, delivered_at = case when p_status = 'delivered' then now() else delivered_at end
  where provider_ref = p_provider_ref and status in ('sent', 'delivered', 'failed');
end $$;

-- ── Landlord actions ──────────────────────────────────────────────────────────────────────
-- "Send reminder now": at most one per tenant per 24 hours (masterplan §7.5).
create or replace function public.send_reminder_now(p_tenancy uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t record; v uuid; v_bal bigint;
begin
  select te.id, te.org_id, te.tenant_id, u.property_id, u.unit_code into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy;
  if t.id is null or not app.can_edit_property(t.org_id, t.property_id) then raise exception 'Not allowed'; end if;
  select balance into v_bal from public.tenancy_balances where tenancy_id = p_tenancy;
  if coalesce(v_bal, 0) <= 0 then raise exception 'Nothing is owed, so no reminder is needed'; end if;
  -- only reminders that actually went out count (a queued future reminder doesn't block one now)
  if exists (select 1 from public.message_outbox where tenancy_id = p_tenancy and kind in ('reminder', 'reminder_manual')
             and status in ('sending', 'sent', 'delivered', 'simulated') and coalesce(sent_at, created_at) > now() - interval '24 hours') then
    raise exception 'This tenant was reminded in the last 24 hours. Try again tomorrow.';
  end if;
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, dedupe_key)
  values (t.org_id, p_tenancy, t.tenant_id, 'reminder_manual', 'reminder_t_plus_3',
          jsonb_build_object('balance', v_bal, 'due_date', (select min(due_date) from public.charge_balances where tenancy_id = p_tenancy and outstanding > 0)),
          'now:' || p_tenancy || ':' || to_char(now(), 'YYYYMMDDHH24MI'))
  returning id into v;
  return v;
end $$;

-- Notices to a whole property or chosen units. Recipients: current tenancies (active or on notice).
create or replace function public.create_notice(p_org uuid, p_property uuid, p_units uuid[], p_title text, p_body_en text, p_body_sw text, p_when timestamptz)
returns int language plpgsql security definer set search_path = '' as $$
declare v_notice uuid; n int;
begin
  if not app.has_role(p_org, array['owner', 'manager']::public.member_role[]) then raise exception 'Not allowed'; end if;
  if p_property is not null and not app.can_edit_property(p_org, p_property) then raise exception 'Not allowed'; end if;
  insert into public.notices (org_id, property_id, unit_ids, title, body_en, body_sw, scheduled_for)
  values (p_org, p_property, p_units, trim(p_title), trim(p_body_en), trim(coalesce(p_body_sw, '')), greatest(coalesce(p_when, now()), now()))
  returning id into v_notice;
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, scheduled_for, notice_id, dedupe_key)
  select p_org, t.id, t.tenant_id, 'notice', 'notice_broadcast', jsonb_build_object('notice_id', v_notice), greatest(coalesce(p_when, now()), now()), v_notice, 'notice:' || v_notice || ':' || t.id
  from public.tenancies t join public.units u on u.id = t.unit_id
  where t.org_id = p_org and t.status in ('active', 'notice')
    and (p_property is null or u.property_id = p_property) and (p_units is null or u.id = any(p_units))
    and app.can_see_property(p_org, u.property_id);
  get diagnostics n = row_count;
  update public.notices set recipients = n where id = v_notice;
  return n;
end $$;

-- Payment plans: manager proposes; the tenant accepts in the portal (Stage 8) or the manager records
-- acceptance. While active, standard reminders stop.
create or replace function public.create_payment_plan(p_tenancy uuid, p_instalments jsonb, p_note text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t record; v uuid; i jsonb; k int := 0; v_total bigint := 0;
begin
  select te.id, te.org_id, te.tenant_id, u.property_id into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy;
  if t.id is null or not app.can_edit_property(t.org_id, t.property_id) then raise exception 'Not allowed'; end if;
  if jsonb_array_length(p_instalments) < 2 or jsonb_array_length(p_instalments) > 12 then raise exception 'A plan has 2 to 12 instalments'; end if;
  for i in select * from jsonb_array_elements(p_instalments) loop v_total := v_total + (i ->> 'amount')::bigint; end loop;
  insert into public.payment_plans (org_id, tenancy_id, total, note) values (t.org_id, p_tenancy, v_total, coalesce(p_note, '')) returning id into v;
  for i in select * from jsonb_array_elements(p_instalments) order by (value ->> 'due_date') loop
    k := k + 1;
    if (i ->> 'due_date')::date < (now() at time zone 'Africa/Nairobi')::date then raise exception 'Instalment dates must be today or later'; end if;
    insert into public.plan_instalments (plan_id, n, due_date, amount) values (v, k, (i ->> 'due_date')::date, (i ->> 'amount')::bigint);
  end loop;
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, plan_id, dedupe_key)
  values (t.org_id, p_tenancy, t.tenant_id, 'plan', 'plan_created', jsonb_build_object('plan_id', v), v, 'plan:' || v);
  return v;
end $$;

create or replace function public.set_plan_status(p_plan uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  select pp.*, u.property_id into p from public.payment_plans pp join public.tenancies t on t.id = pp.tenancy_id join public.units u on u.id = t.unit_id where pp.id = p_plan;
  if p.id is null then raise exception 'Plan not found'; end if;
  if not (app.is_jobs_service() or app.can_edit_property(p.org_id, p.property_id)) then raise exception 'Not allowed'; end if;
  if p_status not in ('active', 'completed', 'missed', 'cancelled') then raise exception 'Bad status'; end if;
  update public.payment_plans set status = p_status, accepted_at = case when p_status = 'active' then coalesce(accepted_at, now()) else accepted_at end where id = p_plan;
end $$;

revoke all on function public.queue_messages, public.claim_outbox, public.outbox_result, public.outbox_delivery,
  public.send_reminder_now, public.create_notice, public.create_payment_plan, public.set_plan_status from public, anon;
grant execute on function public.send_reminder_now, public.create_notice, public.create_payment_plan, public.set_plan_status to authenticated;
