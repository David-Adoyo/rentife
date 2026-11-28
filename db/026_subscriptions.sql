-- Stage 11: Rentife subscriptions, dunning, read-only mode and the admin console (masterplan §7.16, §10.4).
-- Lifecycle maths in src/core/subscription.ts (tested). Payment ingestion and receipting never stop: the read-only
-- guard blocks signed-in landlords only, never the payments, billing or tenant-portal services.

create table if not exists public.platform_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
insert into public.platform_settings (key, value) values
  ('trial_days', '30'), ('grace_days', '14'), ('invoice_due_days', '7'),
  ('rentife_paybill', 'null')            -- {{RENTIFE_PAYBILL}}: set in the admin console when Rentife's Paybill exists
on conflict (key) do nothing;

create table if not exists public.subscriptions (
  org_id uuid primary key references public.organisations(id) on delete cascade,
  status text not null default 'free' check (status in ('free', 'trial', 'active', 'past_due', 'read_only')),
  trial_ends_on date,
  first_match_at timestamptz,
  last_invoiced_period text,
  read_only_since timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.subscriptions (org_id) select id from public.organisations on conflict do nothing;
create or replace function app.org_subscription() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.subscriptions (org_id) values (new.id) on conflict do nothing; return new; end $$;
drop trigger if exists org_subscription on public.organisations;
create trigger org_subscription after insert on public.organisations for each row execute function app.org_subscription();

create table if not exists public.rentife_invoice_counters (year int primary key, last int not null);
create table if not exists public.rentife_invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  number text not null unique,
  period text not null,
  plan text not null, units int not null, unit_price bigint not null, amount bigint not null check (amount >= 0),
  issued_on date not null, due_date date not null,
  status text not null default 'open' check (status in ('open', 'paid', 'void')),
  paid_at timestamptz, method text check (method in ('mpesa', 'card', 'manual')), reference text,
  unique (org_id, period)
);
create table if not exists public.feature_flags (key text not null, org_id uuid references public.organisations(id) on delete cascade, enabled boolean not null,
  updated_at timestamptz not null default now(), unique nulls not distinct (key, org_id));
create table if not exists public.announcements (id uuid primary key default gen_random_uuid(), message text not null check (char_length(message) between 3 and 300),
  tone text not null default 'info' check (tone in ('info', 'warning')), starts_at timestamptz not null default now(), ends_at timestamptz, created_at timestamptz not null default now());
-- Owner's consent for Rentife support to view their account (time-limited, audited in the admin console).
alter table public.organisations add column if not exists support_access_until timestamptz;

do $$
declare t text;
begin
  foreach t in array array['platform_settings', 'subscriptions', 'rentife_invoices', 'rentife_invoice_counters', 'feature_flags', 'announcements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
  end loop;
end $$;
grant select on public.subscriptions, public.rentife_invoices, public.announcements, public.feature_flags to authenticated;
grant select (key, value) on public.platform_settings to authenticated;
drop policy if exists sb_select on public.subscriptions;
create policy sb_select on public.subscriptions for select to authenticated using (app.is_member(org_id));
drop policy if exists ri_select on public.rentife_invoices;
create policy ri_select on public.rentife_invoices for select to authenticated using (app.has_role(org_id, array['owner', 'accountant']::public.member_role[]));
drop policy if exists an_select on public.announcements;
create policy an_select on public.announcements for select to authenticated using (starts_at <= now() and (ends_at is null or ends_at > now()));
drop policy if exists ff_select on public.feature_flags;
create policy ff_select on public.feature_flags for select to authenticated using (org_id is null or app.is_member(org_id));
drop policy if exists ps_select on public.platform_settings;
create policy ps_select on public.platform_settings for select to authenticated using (key in ('rentife_paybill', 'trial_days'));
grant update (support_access_until) on public.organisations to authenticated;

-- ── Trial starts with the first auto-matched payment ───────────────────────────────────────
create or replace function app.first_match_starts_trial() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_days int := (select value::text::int from public.platform_settings where key = 'trial_days');
begin
  if new.match_status = 'auto_matched' and old.match_status is distinct from 'auto_matched' then
    update public.subscriptions set status = 'trial', first_match_at = now(),
      trial_ends_on = (now() at time zone 'Africa/Nairobi')::date + coalesce(v_days, 30), updated_at = now()
    where org_id = new.org_id and status = 'free';
  end if;
  return new;
end $$;
drop trigger if exists first_match_starts_trial on public.payments;
create trigger first_match_starts_trial after update of match_status on public.payments for each row execute function app.first_match_starts_trial();

-- ── Read-only guard ───────────────────────────────────────────────────────────────────────
create or replace function app.is_service() returns boolean language sql stable as $$
  select session_user in ('rentife_payments', 'rentife_jobs', 'rentife_billing', 'rentife_admin_app')
      or (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') $$;
create or replace function app.read_only_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_org uuid := case when tg_op = 'DELETE' then old.org_id else new.org_id end;
begin
  if not app.is_service() and exists (select 1 from public.subscriptions s where s.org_id = v_org and s.status = 'read_only') then
    raise exception 'Your Rentife account is read-only until the subscription is paid. Payments and receipts keep working.' using errcode = 'P0402';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$
declare t text;
begin
  foreach t in array array['properties', 'units', 'tenants', 'tenancies', 'charges', 'adjustments', 'recurring_charges', 'rent_reviews', 'notices',
                           'payment_plans', 'tickets', 'meter_readings', 'expenses', 'owner_statements', 'listings', 'invitations', 'tariffs',
                           'vendors', 'inspections', 'deposit_entries', 'reminder_rules', 'payment_settings', 'owners', 'tax_filings'] loop
    execute format('drop trigger if exists read_only_guard on public.%I', t);
    execute format('create trigger read_only_guard before insert or update or delete on public.%I for each row execute function app.read_only_guard()', t);
  end loop;
end $$;

-- ── Lifecycle (jobs) and payments (Paystack webhook, admin, Rentife's Paybill) ─────────────────
create or replace function public.subscription_apply(p_org uuid, p_status text, p_issue jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v int; y int;
begin
  if not (app.is_jobs_service() or session_user = 'rentife_admin_app') then raise exception 'Not allowed'; end if;
  if p_issue is not null then
    y := extract(year from (p_issue ->> 'issued_on')::date)::int;
    insert into public.rentife_invoice_counters (year, last) values (y, 1) on conflict (year) do update set last = public.rentife_invoice_counters.last + 1 returning last into v;
    insert into public.rentife_invoices (org_id, number, period, plan, units, unit_price, amount, issued_on, due_date, status)
    values (p_org, format('RF-%s-%s', y, lpad(v::text, 5, '0')), p_issue ->> 'period', p_issue ->> 'plan', (p_issue ->> 'units')::int, (p_issue ->> 'unit_price')::bigint,
            (p_issue ->> 'amount')::bigint, (p_issue ->> 'issued_on')::date, (p_issue ->> 'due_date')::date,
            case when (p_issue ->> 'amount')::bigint = 0 then 'paid' else 'open' end)
    on conflict (org_id, period) do nothing;
    update public.subscriptions set last_invoiced_period = p_issue ->> 'period' where org_id = p_org;
  end if;
  update public.subscriptions set status = p_status, updated_at = now(),
    read_only_since = case when p_status = 'read_only' then coalesce(read_only_since, now()) else null end
  where org_id = p_org;
end $$;

create or replace function public.rentife_invoice_paid(p_invoice uuid, p_method text, p_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.rentife_invoices;
begin
  if not (app.is_jobs_service() or app.is_payments_service() or session_user = 'rentife_admin_app') then raise exception 'Not allowed'; end if;
  select * into i from public.rentife_invoices where id = p_invoice for update;
  if i.id is null or i.status <> 'open' then return; end if;
  update public.rentife_invoices set status = 'paid', paid_at = now(), method = p_method, reference = p_reference where id = p_invoice;
  -- Restored at once when nothing is left unpaid (the daily job would also do it).
  if not exists (select 1 from public.rentife_invoices where org_id = i.org_id and status = 'open') then
    update public.subscriptions set status = 'active', read_only_since = null, updated_at = now() where org_id = i.org_id and status in ('past_due', 'read_only');
  end if;
end $$;

revoke all on function public.subscription_apply, public.rentife_invoice_paid from public, anon, authenticated;
grant execute on function public.subscription_apply, public.rentife_invoice_paid to rentife_jobs, rentife_admin_app;
grant execute on function public.rentife_invoice_paid to rentife_payments;
do $$
declare t text;
begin
  foreach t in array array['platform_settings', 'subscriptions', 'rentife_invoices', 'feature_flags', 'announcements'] loop
    execute format('grant select on public.%I to rentife_jobs, rentife_admin_app', t);
    execute format('drop policy if exists svc_read on public.%I', t);
    execute format('create policy svc_read on public.%I for select to rentife_jobs, rentife_admin_app using (true)', t);
  end loop;
end $$;

-- ── Admin console: read across organisations; edit settings, flags, announcements, tax config ──
grant usage on schema public, app to rentife_admin_app;
grant insert, update, delete on public.platform_settings, public.feature_flags, public.announcements to rentife_admin_app;
grant select, insert, update on public.tax_config to rentife_admin_app;
grant update (status, trial_ends_on, updated_at) on public.subscriptions to rentife_admin_app;
do $$
declare t text;
begin
  foreach t in array array['platform_settings', 'feature_flags', 'announcements', 'tax_config', 'subscriptions'] loop
    execute format('drop policy if exists admin_write on public.%I', t);
    execute format('create policy admin_write on public.%I for all to rentife_admin_app using (true) with check (true)', t);
  end loop;
  foreach t in array array['organisations', 'memberships', 'properties', 'units', 'tenancies', 'payments', 'raw_mpesa_events', 'message_outbox',
                           'payment_integrations', 'unmatched_queue', 'tax_config', 'profiles'] loop
    execute format('grant select on public.%I to rentife_admin_app', t);
    execute format('drop policy if exists admin_read on public.%I', t);
    execute format('create policy admin_read on public.%I for select to rentife_admin_app using (true)', t);
  end loop;
end $$;
-- Webhook replay: re-ingest a stored C2B confirmation (deduplicated as usual).
grant execute on function public.ingest_payment(uuid, uuid, bigint, jsonb) to rentife_admin_app;
create or replace function app.is_payments_service() returns boolean language sql stable as $$
  select session_user in ('rentife_payments', 'rentife_admin_app') or (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') $$;
