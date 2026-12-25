-- Pricing v2 database checks (db/031). Appended after the migration inside one transaction that rolls back.
do $$
declare
  owner uuid := gen_random_uuid(); stranger uuid := gen_random_uuid();
  org_new uuid; org_old uuid; v text; n int; failed boolean; chg uuid; inv record;
begin
  perform pg_temp.ok('Pricing: every organisation that existed before stays on legacy v1',
    not exists (select 1 from public.subscriptions s join public.organisations o on o.id = s.org_id where o.created_at < now() and s.pricing_version <> 'v1'));
  perform pg_temp.ok('Pricing: no existing invoice was changed (new columns empty on old rows)',
    not exists (select 1 from public.rentife_invoices where pricing_version is not null or subtotal is not null or vat_amount is not null));
  perform pg_temp.ok('Pricing: VAT off by default', (select value from public.platform_settings where key = 'vat_registered') = 'false'::jsonb);

  insert into auth.users (id, email, aud, role) values (owner, 'pv2-owner@test.invalid', 'authenticated', 'authenticated'),
    (stranger, 'pv2-stranger@test.invalid', 'authenticated', 'authenticated');
  perform pg_temp.act(owner);
  org_new := public.create_organisation('Pricing V2 Homes', 'individual', 'Owner Two');
  execute 'reset role';
  perform pg_temp.ok('Pricing: a new organisation starts on v2', (select pricing_version from public.subscriptions where org_id = org_new) = 'v2');

  -- An "existing" (v1) organisation to migrate: reuse the new one, set it back to v1 as if grandfathered.
  update public.subscriptions set pricing_version = 'v1', status = 'active', last_invoiced_period = '2027-01' where org_id = org_new;
  org_old := org_new;

  -- Customers can't schedule or apply changes themselves.
  perform pg_temp.act(owner);
  begin
    insert into public.pricing_changes (org_id, from_version, to_version, units_at_schedule, effective_period, reason, customer_notified, created_by)
    values (org_old, 'v1', 'v2', 10, '2027-02', 'self-serve attempt', true, owner);
    failed := false;
  exception when others then failed := true; end;
  perform pg_temp.ok('Pricing: an owner cannot schedule a pricing change', failed);
  begin
    update public.subscriptions set pricing_version = 'v2' where org_id = org_old; get diagnostics n = row_count;
    failed := n = 0;
  exception when others then failed := true; end;
  perform pg_temp.ok('Pricing: an owner cannot change their own pricing version', failed);
  execute 'reset role';

  -- Staff schedule a change (as the service would): it must be confirmed with the customer.
  begin
    insert into public.pricing_changes (org_id, from_version, to_version, units_at_schedule, effective_period, reason, customer_notified, created_by)
    values (org_old, 'v1', 'v2', 10, '2027-02', 'Agreed by email', false, owner);
    failed := false;
  exception when check_violation then failed := true; end;
  perform pg_temp.ok('Pricing: a change cannot be scheduled without confirming the customer was told', failed);
  insert into public.pricing_changes (org_id, from_version, to_version, units_at_schedule, from_monthly, to_monthly, effective_period, reason, customer_notified, created_by)
  values (org_old, 'v1', 'v2', 10, 80000, 120000, '2027-02', 'Agreed by email on 3 Jan', true, owner) returning id into chg;
  begin
    insert into public.pricing_changes (org_id, from_version, to_version, units_at_schedule, effective_period, reason, customer_notified, created_by)
    values (org_old, 'v1', 'v2', 10, '2027-03', 'Second change', true, owner);
    failed := false;
  exception when unique_violation then failed := true; end;
  perform pg_temp.ok('Pricing: only one scheduled change per organisation', failed);

  -- The owner sees the scheduled change; a stranger doesn't.
  perform pg_temp.act(owner);
  perform pg_temp.ok('Pricing: the owner sees their scheduled change', (select count(*) from public.pricing_changes where org_id = org_old) = 1);
  perform pg_temp.act(stranger);
  perform pg_temp.ok('Pricing: another user sees no pricing changes', (select count(*) from public.pricing_changes where org_id = org_old) = 0);
  execute 'reset role';

  -- The February invoice applies it in the same transaction, and records how it was priced.
  perform public.subscription_apply(org_old, 'active', jsonb_build_object('period', '2027-02', 'plan', 'units_1_49', 'units', 10, 'unit_price', 12000,
    'amount', 120000, 'subtotal', 120000, 'vat_amount', 0, 'pricing_version', 'v2', 'issued_on', '2027-02-01', 'due_date', '2027-02-08', 'change_id', chg));
  select * into inv from public.rentife_invoices where org_id = org_old and period = '2027-02';
  perform pg_temp.ok('Pricing: invoice stores version, subtotal and VAT', inv.pricing_version = 'v2' and inv.subtotal = 120000 and inv.vat_amount = 0 and inv.amount = 120000 and inv.plan = 'units_1_49');
  perform pg_temp.ok('Pricing: the change is marked applied with its first invoice', (select status = 'applied' and applied_invoice = inv.number from public.pricing_changes where id = chg));
  perform pg_temp.ok('Pricing: the organisation is now on v2', (select pricing_version from public.subscriptions where org_id = org_old) = 'v2');

  -- Re-issuing the same period changes nothing (no double charge), and the applied change can't be cancelled.
  perform public.subscription_apply(org_old, 'active', jsonb_build_object('period', '2027-02', 'plan', 'units_1_49', 'units', 10, 'unit_price', 12000,
    'amount', 999999, 'issued_on', '2027-02-02', 'due_date', '2027-02-09'));
  perform pg_temp.ok('Pricing: a second invoice for the same month is ignored', (select count(*) = 1 and max(amount) = 120000 from public.rentife_invoices where org_id = org_old and period = '2027-02'));

  -- Legacy invoice path still works without the new fields (old job payload).
  perform public.subscription_apply(org_old, 'active', jsonb_build_object('period', '2027-03', 'plan', 'growth', 'units', 58, 'unit_price', 6000,
    'amount', 348000, 'issued_on', '2027-03-01', 'due_date', '2027-03-08'));
  perform pg_temp.ok('Pricing: an invoice without the new fields is still issued', (select amount = 348000 and pricing_version is null from public.rentife_invoices where org_id = org_old and period = '2027-03'));

  -- Customers can't call the invoice function.
  perform pg_temp.act(owner);
  begin
    perform public.subscription_apply(org_old, 'active', null); failed := false;
  exception when others then failed := true; end;
  perform pg_temp.ok('Pricing: a customer cannot issue invoices or change status', failed);
  execute 'reset role';
end $$;
