-- Pricing v2 (Dec 2026): tiered per-occupied-unit pricing (src/core/pricing.ts), with existing customers protected.
--
-- * Every organisation that exists when this runs keeps its current (v1, legacy) pricing. Only organisations created
--   afterwards start on v2. Nothing changes an existing customer's price except a change a staff admin schedules.
-- * Historical invoices are not touched: the new invoice columns are nullable and stay empty on old rows.
-- * Scheduled changes (pricing_changes) take effect at the first invoice for their effective month, in the same
--   transaction that issues it, and keep a full history (who, why, from what, to what, when, which invoice).
-- * VAT: added only while platform setting vat_registered is true (false by default, as invoices are today).
-- Idempotent.

-- ── Subscriptions: pricing version and agreed custom rate ──────────────────────────────────
alter table public.subscriptions add column if not exists pricing_version text not null default 'v1';
alter table public.subscriptions alter column pricing_version set default 'v2';   -- new organisations from here on
do $$ begin
  alter table public.subscriptions add constraint subscriptions_pricing_version_check check (pricing_version in ('v1', 'v2'));
exception when duplicate_object then null; end $$;
alter table public.subscriptions add column if not exists custom_unit_price bigint;    -- cents per occupied unit, an agreed quote
alter table public.subscriptions add column if not exists custom_note text;
do $$ begin
  alter table public.subscriptions add constraint subscriptions_custom_unit_price_check check (custom_unit_price is null or custom_unit_price > 0);
  alter table public.subscriptions add constraint subscriptions_custom_note_check check (custom_note is null or char_length(custom_note) <= 300);
exception when duplicate_object then null; end $$;

-- ── Invoices: what each invoice was worked out from (new invoices only) ─────────────────────
alter table public.rentife_invoices add column if not exists pricing_version text;
alter table public.rentife_invoices add column if not exists subtotal bigint;        -- cents, before VAT
alter table public.rentife_invoices add column if not exists vat_amount bigint;      -- cents
alter table public.rentife_invoices add column if not exists prorated_days int;      -- first invoice only: days charged …
alter table public.rentife_invoices add column if not exists period_days int;        -- … of this many in the month

-- ── Platform settings: VAT ──────────────────────────────────────────────────────────────────
insert into public.platform_settings (key, value) values ('vat_registered', 'false'), ('vat_rate', '0.16') on conflict (key) do nothing;
drop policy if exists ps_select on public.platform_settings;
create policy ps_select on public.platform_settings for select to authenticated using (key in ('rentife_paybill', 'trial_days', 'vat_registered', 'vat_rate'));

-- ── Pricing changes: admin-scheduled migrations with full history ──────────────────────────
create table if not exists public.pricing_changes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  from_version text not null,
  to_version text not null check (to_version in ('v1', 'v2')),
  from_custom_unit_price bigint,
  to_custom_unit_price bigint check (to_custom_unit_price is null or to_custom_unit_price > 0),
  units_at_schedule int not null check (units_at_schedule >= 0),
  from_monthly bigint,            -- cents a month at units_at_schedule, before (null: needed a quote)
  to_monthly bigint,              -- cents a month at units_at_schedule, after (null: needs a quote)
  effective_period text not null check (effective_period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  reason text not null check (char_length(reason) between 5 and 500),
  customer_notified boolean not null check (customer_notified),   -- staff confirm the customer was told in writing
  status text not null default 'scheduled' check (status in ('scheduled', 'applied', 'cancelled')),
  created_by uuid not null,       -- rentife.admins.id (also in the admin audit log)
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  applied_invoice text,
  cancelled_at timestamptz,
  cancelled_by uuid
);
create unique index if not exists pricing_changes_one_scheduled on public.pricing_changes (org_id) where status = 'scheduled';
create index if not exists pricing_changes_org on public.pricing_changes (org_id, created_at desc);
alter table public.pricing_changes enable row level security;
alter table public.pricing_changes force row level security;
revoke all on public.pricing_changes from anon, public, authenticated;
-- Owners and accountants see their organisation's changes (the Plan page announces a scheduled one).
grant select on public.pricing_changes to authenticated;
drop policy if exists pc_select on public.pricing_changes;
create policy pc_select on public.pricing_changes for select to authenticated using (app.has_role(org_id, array['owner', 'accountant']::public.member_role[]));
grant select on public.pricing_changes to rentife_jobs, rentife_admin_app;
drop policy if exists svc_read on public.pricing_changes;
create policy svc_read on public.pricing_changes for select to rentife_jobs, rentife_admin_app using (true);
-- Staff schedule and cancel; they can't edit or delete history. Applying happens only in subscription_apply.
grant insert on public.pricing_changes to rentife_admin_app;
grant update (status, cancelled_at, cancelled_by) on public.pricing_changes to rentife_admin_app;
drop policy if exists admin_insert on public.pricing_changes;
create policy admin_insert on public.pricing_changes for insert to rentife_admin_app with check (status = 'scheduled');
drop policy if exists admin_cancel on public.pricing_changes;
create policy admin_cancel on public.pricing_changes for update to rentife_admin_app using (status = 'scheduled') with check (status = 'cancelled');

-- ── Issue an invoice and, in the same transaction, apply the pricing change it was priced with ─
create or replace function public.subscription_apply(p_org uuid, p_status text, p_issue jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v int; y int; v_number text; c public.pricing_changes;
begin
  if not (app.is_jobs_service() or session_user = 'rentife_admin_app') then raise exception 'Not allowed'; end if;
  if p_issue is not null then
    y := extract(year from (p_issue ->> 'issued_on')::date)::int;
    insert into public.rentife_invoice_counters (year, last) values (y, 1) on conflict (year) do update set last = public.rentife_invoice_counters.last + 1 returning last into v;
    insert into public.rentife_invoices (org_id, number, period, plan, units, unit_price, amount, issued_on, due_date, status,
                                         pricing_version, subtotal, vat_amount, prorated_days, period_days)
    values (p_org, format('RF-%s-%s', y, lpad(v::text, 5, '0')), p_issue ->> 'period', p_issue ->> 'plan', (p_issue ->> 'units')::int, (p_issue ->> 'unit_price')::bigint,
            (p_issue ->> 'amount')::bigint, (p_issue ->> 'issued_on')::date, (p_issue ->> 'due_date')::date,
            case when (p_issue ->> 'amount')::bigint = 0 then 'paid' else 'open' end,
            p_issue ->> 'pricing_version', (p_issue ->> 'subtotal')::bigint, (p_issue ->> 'vat_amount')::bigint,
            (p_issue ->> 'prorated_days')::int, (p_issue ->> 'period_days')::int)
    on conflict (org_id, period) do nothing
    returning number into v_number;
    update public.subscriptions set last_invoiced_period = p_issue ->> 'period' where org_id = p_org;
    -- The scheduled change this invoice was priced with becomes the organisation's pricing from now on.
    if v_number is not null and p_issue ? 'change_id' then
      select * into c from public.pricing_changes where id = (p_issue ->> 'change_id')::uuid and org_id = p_org and status = 'scheduled' for update;
      if c.id is not null then
        update public.pricing_changes set status = 'applied', applied_at = now(), applied_invoice = v_number where id = c.id;
        update public.subscriptions set pricing_version = c.to_version, custom_unit_price = c.to_custom_unit_price where org_id = p_org;
      end if;
    end if;
  end if;
  update public.subscriptions set status = p_status, updated_at = now(),
    read_only_since = case when p_status = 'read_only' then coalesce(read_only_since, now()) else null end
  where org_id = p_org;
end $$;
revoke all on function public.subscription_apply from public, anon, authenticated;
grant execute on function public.subscription_apply to rentife_jobs, rentife_admin_app;
