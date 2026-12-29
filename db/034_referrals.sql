-- 034: Referral programme. A customer who refers another business earns one free month: once the referred
-- business pays its first Rentife invoice (above zero), the referrer's next full-month invoice is credited in full.
-- The referred business gets nothing extra (it already has the free setup and trial). Approved by the owner, 29 Dec 2026.

-- Each organisation's referral code (used in rentife.co.ke/signup?ref=CODE).
alter table public.organisations add column if not exists referral_code text unique
  check (referral_code is null or referral_code ~ '^[A-Z0-9]{8}$');
create or replace function app.new_referral_code() returns text language plpgsql volatile set search_path = '' as $$
declare c text;
begin
  loop
    -- Unambiguous characters only (no 0/O, 1/I/L).
    c := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 8));
    exit when not exists (select 1 from public.organisations where referral_code = c);
  end loop;
  return c;
end $$;
update public.organisations set referral_code = app.new_referral_code() where referral_code is null;
alter table public.organisations alter column referral_code set default app.new_referral_code();

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_org uuid not null references public.organisations(id) on delete cascade,
  referred_org uuid not null unique references public.organisations(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'earned', 'applied', 'void')),
  created_at timestamptz not null default now(),
  earned_at timestamptz,
  earned_invoice text,       -- the referred business's first paid invoice
  applied_at timestamptz,
  applied_invoice text,      -- the referrer's invoice the free month was applied to
  credit_amount bigint,      -- cents credited
  check (referrer_org <> referred_org)
);
create index if not exists referrals_referrer on public.referrals (referrer_org, status);
alter table public.referrals enable row level security;
drop policy if exists referrals_read on public.referrals;
-- Owners and managers of the referring organisation can see their referrals; nobody writes directly.
create policy referrals_read on public.referrals for select to authenticated
  using (exists (select 1 from public.memberships m where m.org_id = referrer_org and m.user_id = auth.uid() and m.role in ('owner', 'manager')));
grant select on public.referrals to authenticated;
grant select on public.referrals to rentife_jobs, rentife_admin_app;
drop policy if exists svc_read on public.referrals;
create policy svc_read on public.referrals for select to rentife_jobs, rentife_admin_app using (true);

-- Referral credit shown on the invoice it reduced.
alter table public.rentife_invoices add column if not exists referral_credit bigint not null default 0 check (referral_credit >= 0);

-- Called by the owner right after creating a new organisation, with the code from their sign-up link.
create or replace function public.claim_referral(p_org uuid, p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_ref uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then return false; end if;
  -- Only the owner who created this organisation, within a day of creating it, and only once.
  if not exists (select 1 from public.organisations o where o.id = p_org and o.created_by = v_uid and o.created_at > now() - interval '1 day') then return false; end if;
  if exists (select 1 from public.referrals where referred_org = p_org) then return false; end if;
  select id into v_ref from public.organisations where referral_code = upper(trim(p_code)) and archived_at is null;
  if v_ref is null or v_ref = p_org then return false; end if;
  -- No referring yourself: the new owner must not already belong to the referring organisation.
  if exists (select 1 from public.memberships where org_id = v_ref and user_id = v_uid) then return false; end if;
  insert into public.referrals (referrer_org, referred_org) values (v_ref, p_org) on conflict do nothing;
  return true;
end $$;
revoke all on function public.claim_referral(uuid, text) from public, anon;
grant execute on function public.claim_referral(uuid, text) to authenticated;

-- Earn: the referred business's first paid invoice above zero.
create or replace function public.rentife_invoice_paid(p_invoice uuid, p_method text, p_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.rentife_invoices;
begin
  if not (app.is_jobs_service() or app.is_payments_service() or session_user = 'rentife_admin_app') then raise exception 'Not allowed'; end if;
  select * into i from public.rentife_invoices where id = p_invoice for update;
  if i.id is null or i.status <> 'open' then return; end if;
  update public.rentife_invoices set status = 'paid', paid_at = now(), method = p_method, reference = p_reference where id = p_invoice;
  if i.amount > 0 then
    update public.referrals set status = 'earned', earned_at = now(), earned_invoice = i.number
     where referred_org = i.org_id and status = 'pending';
  end if;
  -- Restored at once when nothing is left unpaid (the daily job would also do it).
  if not exists (select 1 from public.rentife_invoices where org_id = i.org_id and status = 'open') then
    update public.subscriptions set status = 'active', read_only_since = null, updated_at = now() where org_id = i.org_id and status in ('past_due', 'read_only');
  end if;
end $$;
revoke all on function public.rentife_invoice_paid from public, anon, authenticated;
grant execute on function public.rentife_invoice_paid to rentife_jobs, rentife_admin_app, rentife_payments;

-- Apply: one earned credit makes the referrer's next full-month invoice (not a prorated first invoice) free.
create or replace function public.subscription_apply(p_org uuid, p_status text, p_issue jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v int; y int; v_number text; c public.pricing_changes; r public.referrals; v_amount bigint; v_credit bigint := 0;
begin
  if not (app.is_jobs_service() or session_user = 'rentife_admin_app') then raise exception 'Not allowed'; end if;
  if p_issue is not null then
    v_amount := (p_issue ->> 'amount')::bigint;
    if v_amount > 0 and p_issue ->> 'prorated_days' is null then
      select * into r from public.referrals where referrer_org = p_org and status = 'earned' order by earned_at limit 1 for update;
      if r.id is not null then v_credit := v_amount; end if;
    end if;
    y := extract(year from (p_issue ->> 'issued_on')::date)::int;
    insert into public.rentife_invoice_counters (year, last) values (y, 1) on conflict (year) do update set last = public.rentife_invoice_counters.last + 1 returning last into v;
    insert into public.rentife_invoices (org_id, number, period, plan, units, unit_price, amount, issued_on, due_date, status,
                                         pricing_version, subtotal, vat_amount, prorated_days, period_days, referral_credit)
    values (p_org, format('RF-%s-%s', y, lpad(v::text, 5, '0')), p_issue ->> 'period', p_issue ->> 'plan', (p_issue ->> 'units')::int, (p_issue ->> 'unit_price')::bigint,
            v_amount - v_credit, (p_issue ->> 'issued_on')::date, (p_issue ->> 'due_date')::date,
            case when v_amount - v_credit = 0 then 'paid' else 'open' end,
            p_issue ->> 'pricing_version', (p_issue ->> 'subtotal')::bigint, (p_issue ->> 'vat_amount')::bigint,
            (p_issue ->> 'prorated_days')::int, (p_issue ->> 'period_days')::int, v_credit)
    on conflict (org_id, period) do nothing
    returning number into v_number;
    if v_number is not null and v_credit > 0 then
      update public.referrals set status = 'applied', applied_at = now(), applied_invoice = v_number, credit_amount = v_credit where id = r.id;
    end if;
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
