-- Referral programme checks (db/034). Appended after the migration inside one transaction that rolls back.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  org_a uuid; org_a2 uuid; org_b uuid; org_c uuid; code text; ok_claim boolean; n int; failed boolean; inv record; inv_b uuid;
  issue jsonb := '{"plan":"units_1_49","units":20,"unit_price":12000,"amount":240000,"subtotal":240000,"vat_amount":0,"pricing_version":"v2","period_days":31}';
begin
  perform pg_temp.ok('Referrals: every existing organisation has an 8-character code',
    not exists (select 1 from public.organisations where referral_code is null or referral_code !~ '^[A-Z0-9]{8}$'));
  insert into auth.users (id, email, aud, role) values (a, 'ref-a@test.invalid', 'authenticated', 'authenticated'),
    (b, 'ref-b@test.invalid', 'authenticated', 'authenticated'), (c, 'ref-c@test.invalid', 'authenticated', 'authenticated');
  perform pg_temp.act(a); org_a := public.create_organisation('Referrer Homes', 'individual', 'Ann Referrer');
  org_a2 := public.create_organisation('Referrer Second Homes', 'individual', 'Ann Referrer');
  execute 'reset role';
  select referral_code into code from public.organisations where id = org_a;
  perform pg_temp.ok('Referrals: a new organisation gets a code', code ~ '^[A-Z0-9]{8}$');

  perform pg_temp.act(b); org_b := public.create_organisation('Referred Flats', 'individual', 'Ben Referred');
  ok_claim := public.claim_referral(org_b, lower(code));
  perform pg_temp.ok('Referrals: a new business can claim a code (case-insensitive)', ok_claim);
  perform pg_temp.ok('Referrals: a code can only be claimed once per business', not public.claim_referral(org_b, code));
  perform pg_temp.ok('Referrals: the referred owner cannot see the referrer''s referral list', not exists (select 1 from public.referrals));
  begin update public.referrals set status = 'earned'; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Referrals: a customer cannot change a referral', failed);
  execute 'reset role';

  perform pg_temp.act(a);
  perform pg_temp.ok('Referrals: you cannot refer your own second organisation', not public.claim_referral(org_a2, code));
  perform pg_temp.ok('Referrals: the referrer sees the referral as pending', (select status from public.referrals where referred_org = org_b) = 'pending');
  execute 'reset role';
  perform pg_temp.act(c); org_c := public.create_organisation('Other Homes', 'individual', 'Cy Other');
  perform pg_temp.ok('Referrals: an unknown code is refused', not public.claim_referral(org_c, 'ZZZZZZZZ'));
  perform pg_temp.ok('Referrals: only the creator can claim for an organisation', not public.claim_referral(org_b, code));
  execute 'reset role';

  -- Earn: the referred business's first paid invoice above zero.
  perform public.subscription_apply(org_b, 'active', issue || '{"period":"2027-01","issued_on":"2027-01-01","due_date":"2027-01-08"}');
  select id into inv_b from public.rentife_invoices where org_id = org_b and period = '2027-01';
  perform pg_temp.ok('Referrals: issuing the referred business''s invoice earns nothing yet', (select status from public.referrals where referred_org = org_b) = 'pending');
  perform public.rentife_invoice_paid(inv_b, 'manual', 'TEST');
  perform pg_temp.ok('Referrals: paying it earns the referrer a free month', (select status from public.referrals where referred_org = org_b) = 'earned');

  -- Apply: not to a prorated first invoice, then in full to the next full month, once.
  perform public.subscription_apply(org_a, 'active', issue || '{"period":"2027-01","issued_on":"2027-01-15","due_date":"2027-01-22","amount":130000,"prorated_days":17}');
  select * into inv from public.rentife_invoices where org_id = org_a and period = '2027-01';
  perform pg_temp.ok('Referrals: the credit is not used on a prorated first invoice', inv.amount = 130000 and inv.referral_credit = 0 and inv.status = 'open');
  perform public.subscription_apply(org_a, 'active', issue || '{"period":"2027-02","issued_on":"2027-02-01","due_date":"2027-02-08"}');
  select * into inv from public.rentife_invoices where org_id = org_a and period = '2027-02';
  perform pg_temp.ok('Referrals: the next full-month invoice is free', inv.amount = 0 and inv.referral_credit = 240000 and inv.status = 'paid');
  perform pg_temp.ok('Referrals: the referral records the invoice it was applied to',
    (select status = 'applied' and applied_invoice = inv.number and credit_amount = 240000 from public.referrals where referred_org = org_b));
  perform public.subscription_apply(org_a, 'active', issue || '{"period":"2027-03","issued_on":"2027-03-01","due_date":"2027-03-08"}');
  select * into inv from public.rentife_invoices where org_id = org_a and period = '2027-03';
  perform pg_temp.ok('Referrals: one referral gives one free month only', inv.amount = 240000 and inv.referral_credit = 0);
  perform pg_temp.ok('Referrals: the referred business pays its own invoices in full', (select amount from public.rentife_invoices where id = inv_b) = 240000);
end $$;

-- db/035: staff void (runs only when 035 is applied)
do $$
declare r uuid; done boolean;
begin
  if to_regprocedure('public.admin_void_referral(uuid,text)') is null then return; end if;
  select id into r from public.referrals where status in ('pending', 'earned') limit 1;
  if r is null then return; end if;
  done := public.admin_void_referral(r, 'Test: misuse');
  perform pg_temp.ok('Referrals: staff can void an unused referral with a reason', done and (select status from public.referrals where id = r) = 'void');
  perform pg_temp.ok('Referrals: a void referral cannot be voided again', not public.admin_void_referral(r, 'Test: again'));
  perform pg_temp.ok('Referrals: customers cannot call the void function',
    not has_function_privilege('authenticated', 'public.admin_void_referral(uuid,text)', 'execute'));
end $$;
