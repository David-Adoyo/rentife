-- RLS test suite for Stage 3 (masterplan §17: "RLS tests prove isolation between orgs and the
-- caretaker/owner scopes"). Runs in one transaction and rolls back: no data is left behind.
-- Output: one row per check with ok = true/false.
begin;

create temp table results (n serial, check_name text, ok boolean, detail text) on commit drop;
grant all on results to authenticated;
grant usage, select on sequence results_n_seq to authenticated;

create or replace function pg_temp.act(p_uid uuid, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal,
    'email', (select email from auth.users where id = p_uid))::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.ok(p_name text, p_ok boolean, p_detail text default null) returns void language sql as $$
  insert into results (check_name, ok, detail) values (p_name, coalesce(p_ok, false), p_detail) $$;

do $$
declare
  alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid(); mgr uuid := gen_random_uuid();
  care uuid := gen_random_uuid(); acc uuid := gen_random_uuid(); po uuid := gen_random_uuid(); newbie uuid := gen_random_uuid();
  org_a uuid; org_b uuid; p1 uuid; p2 uuid; pb uuid; u1 uuid; u2 uuid; ub uuid; t1 uuid; tb uuid; o1 uuid;
  n int; v text; failed boolean; token text := 'test-invite-token';
begin
  insert into auth.users (id, email, aud, role) values
    (alice, 'alice@test.invalid', 'authenticated', 'authenticated'), (bob, 'bob@test.invalid', 'authenticated', 'authenticated'),
    (mgr, 'mgr@test.invalid', 'authenticated', 'authenticated'), (care, 'care@test.invalid', 'authenticated', 'authenticated'),
    (acc, 'acc@test.invalid', 'authenticated', 'authenticated'), (po, 'po@test.invalid', 'authenticated', 'authenticated'),
    (newbie, 'newbie@test.invalid', 'authenticated', 'authenticated');

  -- Alice builds organisation A
  perform pg_temp.act(alice);
  org_a := public.create_organisation('Mwangaza Homes', 'agency', 'Alice Wanjiku');
  insert into public.owners (org_id, full_name) values (org_a, 'Owner One') returning id into o1;
  insert into public.properties (org_id, name, code_prefix) values (org_a, 'Sunrise Court', 'SUN') returning id into p1;
  insert into public.properties (org_id, name, code_prefix, owner_id) values (org_a, 'Acacia Apartments', 'ACA', o1) returning id into p2;
  insert into public.units (org_id, property_id, label, unit_code, rent_amount) values (org_a, p1, 'B4', '', 1500000) returning id into u1;
  insert into public.units (org_id, property_id, label, unit_code, rent_amount) values (org_a, p2, 'B4', '', 2200000) returning id into u2;
  insert into public.tenants (org_id, full_name, phones) values (org_a, 'Wanjiru Kamau', array['+254712345678']) returning id into t1;
  insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_a, u1, t1, current_date, 1500000, 5);

  -- Bob builds organisation B
  perform pg_temp.act(bob);
  org_b := public.create_organisation('Bob Lettings', 'individual', 'Bob Otieno');
  insert into public.properties (org_id, name, code_prefix) values (org_b, 'Baraka Flats', 'BAR') returning id into pb;
  insert into public.units (org_id, property_id, label, unit_code) values (org_b, pb, 'G1', '') returning id into ub;
  insert into public.tenants (org_id, full_name) values (org_b, 'Bob Tenant') returning id into tb;

  -- Team in org A (added as postgres, as an accepted invitation would)
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, property_scope, two_factor_required) values (org_a, mgr, 'manager', array[p1], true);
  insert into public.memberships (org_id, user_id, role, property_scope) values (org_a, care, 'caretaker', array[p1]);
  insert into public.memberships (org_id, user_id, role) values (org_a, acc, 'accountant');
  insert into public.memberships (org_id, user_id, role, owner_id) values (org_a, po, 'passive_owner', o1);

  -- ── Unit codes ──
  perform pg_temp.act(alice);
  select unit_code into v from public.units where id = u1;
  perform pg_temp.ok('Unit code generated from prefix + label', v = 'SUN-B4', v);
  select count(*) into n from public.unit_codes where unit_id = u1 and code_norm = 'B4';
  perform pg_temp.ok('Bare label "B4" kept as an alias for the first unit', n = 1);
  select count(*) into n from public.unit_codes where unit_id = u2 and code_norm = 'B4';
  perform pg_temp.ok('Duplicate alias "B4" not given to a second unit (no ambiguous matches)', n = 0);
  select status::text into v from public.units where id = u1;
  perform pg_temp.ok('Active tenancy marks the unit occupied', v = 'occupied', v);

  -- ── Organisation isolation (Bob vs org A) ──
  perform pg_temp.act(bob);
  select count(*) into n from public.organisations where id = org_a;        perform pg_temp.ok('Other org: organisation hidden', n = 0);
  select count(*) into n from public.properties where org_id = org_a;       perform pg_temp.ok('Other org: properties hidden', n = 0);
  select count(*) into n from public.units where org_id = org_a;            perform pg_temp.ok('Other org: units hidden', n = 0);
  select count(*) into n from public.unit_board where org_id = org_a;       perform pg_temp.ok('Other org: unit board hidden', n = 0);
  select count(*) into n from public.tenants where org_id = org_a;          perform pg_temp.ok('Other org: tenants hidden', n = 0);
  select count(*) into n from public.tenancies where org_id = org_a;        perform pg_temp.ok('Other org: tenancies hidden', n = 0);
  select count(*) into n from public.audit_log where org_id = org_a;        perform pg_temp.ok('Other org: audit log hidden', n = 0);
  select count(*) into n from public.memberships where org_id = org_a;      perform pg_temp.ok('Other org: team hidden', n = 0);
  failed := false; begin
    insert into public.units (org_id, property_id, label, unit_code) values (org_a, p1, 'X9', '');
  exception when others then failed := true; end;
  perform pg_temp.ok('Other org: cannot add a unit to someone else''s property', failed);
  failed := false; begin
    insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_b, ub, t1, current_date, 100, 5);
  exception when others then failed := true; end;
  perform pg_temp.ok('Other org: cannot link own unit to another org''s tenant', failed);
  update public.tenants set full_name = 'Hacked' where id = t1; get diagnostics n = row_count;
  perform pg_temp.ok('Other org: cannot edit another org''s tenant', n = 0);
  failed := false; begin perform public.suggest_prefix(org_a, 'Test'); exception when others then failed := true; end;
  perform pg_temp.ok('Other org: cannot call helper functions on another org', failed);

  -- ── Two-factor enforced in the database ──
  perform pg_temp.act(alice, 'aal1');
  select count(*) into n from public.properties where org_id = org_a;
  perform pg_temp.ok('Owner without two-factor (aal1) sees nothing', n = 0);
  perform pg_temp.act(alice, 'aal2');
  select count(*) into n from public.properties where org_id = org_a;
  perform pg_temp.ok('Owner with two-factor (aal2) sees all properties', n = 2, n::text);

  -- ── Manager scoped to Sunrise Court ──
  perform pg_temp.act(mgr, 'aal1');
  select count(*) into n from public.properties where org_id = org_a;       perform pg_temp.ok('Manager without two-factor sees nothing', n = 0);
  perform pg_temp.act(mgr);
  select count(*) into n from public.properties where org_id = org_a;       perform pg_temp.ok('Scoped manager sees only their property', n = 1, n::text);
  update public.units set rent_amount = 1600000 where id = u1; get diagnostics n = row_count;
  perform pg_temp.ok('Scoped manager can edit a unit in scope', n = 1);
  update public.units set rent_amount = 1 where id = u2; get diagnostics n = row_count;
  perform pg_temp.ok('Scoped manager cannot edit a unit out of scope', n = 0);
  failed := false; begin
    insert into public.properties (org_id, name, code_prefix) values (org_a, 'New Place', 'NEW');
  exception when others then failed := true; end;
  perform pg_temp.ok('Scoped manager cannot create properties', failed);
  select count(*) into n from public.tenants where id = t1;                 perform pg_temp.ok('Scoped manager sees tenants of their property', n = 1);
  select count(*) into n from public.audit_log where org_id = org_a;        perform pg_temp.ok('Manager cannot read the audit log', n = 0);
  failed := false; begin
    insert into public.memberships (org_id, user_id, role) values (org_a, newbie, 'manager');
  exception when others then failed := true; end;
  perform pg_temp.ok('Manager cannot add team members', failed);

  -- ── Caretaker ──
  perform pg_temp.act(care);
  select count(*) into n from public.unit_board where org_id = org_a;       perform pg_temp.ok('Caretaker sees units of their property on the board', n = 1, n::text);
  select count(*) into n from public.unit_board where org_id = org_a and rent_amount is not null;
  perform pg_temp.ok('Caretaker cannot see rent amounts', n = 0);
  select count(*) into n from public.units where org_id = org_a;            perform pg_temp.ok('Caretaker cannot read the units table directly', n = 0);
  select count(*) into n from public.tenants where org_id = org_a;          perform pg_temp.ok('Caretaker cannot see tenant details', n = 0);
  select count(*) into n from public.tenancies where org_id = org_a;        perform pg_temp.ok('Caretaker cannot see tenancies', n = 0);
  update public.units set status = 'vacant' where id = u1; get diagnostics n = row_count;
  perform pg_temp.ok('Caretaker cannot change units', n = 0);

  -- ── Accountant (read-only) ──
  perform pg_temp.act(acc);
  select count(*) into n from public.units where org_id = org_a;            perform pg_temp.ok('Accountant sees all units', n = 2, n::text);
  select count(*) into n from public.tenants where org_id = org_a;          perform pg_temp.ok('Accountant sees tenants', n = 1);
  select count(*) into n from public.unit_board where org_id = org_a and rent_amount is not null;
  perform pg_temp.ok('Accountant sees rent amounts', n = 2);
  update public.tenants set full_name = 'Changed' where id = t1; get diagnostics n = row_count;
  perform pg_temp.ok('Accountant cannot edit tenants', n = 0);
  update public.units set rent_amount = 1 where org_id = org_a; get diagnostics n = row_count;
  perform pg_temp.ok('Accountant cannot edit units', n = 0);

  -- ── Passive (diaspora) owner linked to Acacia only ──
  perform pg_temp.act(po);
  select count(*) into n from public.properties where org_id = org_a;       perform pg_temp.ok('Passive owner sees only their own property', n = 1, n::text);
  select count(*) into n from public.properties where id = p1;              perform pg_temp.ok('Passive owner cannot see other owners'' properties', n = 0);
  select count(*) into n from public.tenancies where org_id = org_a;        perform pg_temp.ok('Passive owner sees no tenancies outside their units', n = 0);
  update public.units set rent_amount = 1 where id = u2; get diagnostics n = row_count;
  perform pg_temp.ok('Passive owner cannot edit (read-only)', n = 0);

  -- ── Data rules ──
  perform pg_temp.act(alice);
  failed := false; begin
    insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_a, u1, t1, current_date, 1, 5);
  exception when others then failed := true; end;
  perform pg_temp.ok('Only one live tenancy per unit', failed);
  failed := false; begin
    insert into public.tenants (org_id, full_name, phones) values (org_a, 'Bad Phone', array['0712345678']);
  exception when others then failed := true; end;
  perform pg_temp.ok('Phone numbers must be in +254 format', failed);
  failed := false; begin
    delete from public.memberships where org_id = org_a and user_id = alice;
  exception when others then failed := true; end;
  perform pg_temp.ok('The last owner cannot be removed', failed);

  -- ── Audit log ──
  select count(*) into n from public.audit_log where org_id = org_a;
  perform pg_temp.ok('Every change is written to the audit log', n >= 8, n::text || ' entries');
  select count(*) into n from public.audit_log where org_id = org_a and entity = 'units' and action = 'update' and actor = mgr;
  perform pg_temp.ok('Audit log records who made a change', n = 1);
  execute 'reset role';
  failed := false; begin update public.audit_log set action = 'x' where org_id = org_a; exception when others then failed := true; end;
  perform pg_temp.ok('Audit log cannot be edited, even by the database owner', failed);

  -- ── Invitations ──
  insert into public.invitations (org_id, email, role, token_hash, invited_by)
    values (org_a, 'newbie@test.invalid', 'accountant', encode(extensions.digest(token, 'sha256'), 'hex'), alice);
  perform pg_temp.act(bob);
  failed := false; begin perform public.accept_invitation(token); exception when others then failed := true; end;
  perform pg_temp.ok('Invitation cannot be used by a different email address', failed);
  perform pg_temp.act(newbie);
  begin
    perform public.accept_invitation(token);
    select count(*) into n from public.properties where org_id = org_a;
    perform pg_temp.ok('Invited person joins with their role', n = 2, n::text);
  exception when others then perform pg_temp.ok('Invited person joins with their role', false, sqlerrm); end;
  failed := false; begin perform public.accept_invitation(token); exception when others then failed := true; end;
  perform pg_temp.ok('Invitation link works only once', failed);

  -- ── Stage 4: register import, payment settings, reminders ──
  perform pg_temp.act(alice);
  declare res jsonb; begin
    res := public.import_register(p1, '[{"label":"C1","rent":1200000,"tenant_name":"Achieng Otieno","phones":["+254711000001"],"move_in":"2026-11-01"},
                                       {"label":"C2","rent":1200000},{"label":"C3","unit_code":"SUN-CORNER","rent":900000}]'::jsonb);
    perform pg_temp.ok('Register import adds units and tenants in one go', (res ->> 'units')::int = 3 and (res ->> 'tenants')::int = 1, res::text);
  exception when others then perform pg_temp.ok('Register import adds units and tenants in one go', false, sqlerrm); end;
  select count(*) into n from public.units where property_id = p1 and unit_code = 'SUN-CORNER';
  perform pg_temp.ok('Import honours an edited unit code', n = 1);
  select count(*) into n from public.units where org_id = org_a;
  failed := false; begin
    perform public.import_register(p1, '[{"label":"D1","rent":100},{"label":"D2","rent":100,"tenant_name":"Bad","phones":["0712"]}]'::jsonb);
  exception when others then failed := true; end;
  perform pg_temp.ok('A bad row cancels the whole import (nothing half-done)', failed and n = (select count(*) from public.units where org_id = org_a));
  failed := false; begin perform public.import_register(p1, '[{"label":"E1","unit_code":"SUN-B4","rent":1}]'::jsonb); exception when others then failed := true; end;
  perform pg_temp.ok('Import refuses a unit code already in use', failed);
  insert into public.payment_settings (org_id, method, shortcode) values (org_a, 'mpesa_paybill', '522533');
  perform pg_temp.act(bob);
  failed := false; begin perform public.import_register(p1, '[{"label":"X1","rent":1}]'::jsonb); exception when others then failed := true; end;
  perform pg_temp.ok('Other org: cannot import into someone else''s property', failed);
  select count(*) into n from public.payment_settings where org_id = org_a; perform pg_temp.ok('Other org: payment settings hidden', n = 0);
  failed := false; begin perform public.set_onboarding_step(org_a, 5::smallint); exception when others then failed := true; end;
  perform pg_temp.ok('Other org: cannot change onboarding progress', failed);
  perform pg_temp.act(care);
  failed := false; begin perform public.import_register(p1, '[{"label":"Y1","rent":1}]'::jsonb); exception when others then failed := true; end;
  perform pg_temp.ok('Caretaker cannot import units', failed);
  select count(*) into n from public.payment_settings where org_id = org_a; perform pg_temp.ok('Caretaker can read the Paybill (for the building notice)', n = 1);
  perform pg_temp.act(mgr);
  update public.payment_settings set shortcode = '999999' where org_id = org_a; get diagnostics n = row_count;
  perform pg_temp.ok('Manager cannot change how tenants pay', n = 0);
  insert into public.reminder_rules (org_id, tone) values (org_a, 'gentle');
  select count(*) into n from public.reminder_rules where org_id = org_a; perform pg_temp.ok('Manager can set the reminder tone', n = 1);

  -- ── Anonymous visitors ──
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  failed := false; begin select count(*) into n from public.properties; exception when others then failed := true; end;
  execute 'reset role';
  perform pg_temp.ok('Signed-out visitors cannot read any table', failed);
end $$;

-- ── Stage 5: billing and ledger ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  mgr uuid := (select id from auth.users where email = 'mgr@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  acc uuid := (select id from auth.users where email = 'acc@test.invalid');
  po uuid := (select id from auth.users where email = 'po@test.invalid');
  org_a uuid; ta uuid; ch uuid; r jsonb; n int; b bigint; failed boolean; msg text;
  rent jsonb;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select t.id into ta from public.tenancies t where t.org_id = org_a;
  select count(*) into n from public.charge_types where org_id = org_a;
  perform pg_temp.ok('Billing: new organisation gets the standard charge types', n >= 10, n::text);
  rent := jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'charge_type', 'rent', 'period', '2026-12', 'amount', 1500000,
            'due_date', '2026-12-05', 'description', 'Rent Dec 2026', 'source', 'billing_run'));

  perform pg_temp.act(alice);
  r := public.post_charges(org_a, '2026-11-30', 'manual', rent);
  perform pg_temp.ok('Billing: owner posts a rent charge with ledger entry and invoice', (r->>'charges')::int = 1 and (r->>'invoices')::int = 1
    and (select count(*) from public.ledger_entries where tenancy_id = ta and debit = 1500000) = 1, r::text);
  r := public.post_charges(org_a, '2026-11-30', 'manual', rent);
  perform pg_temp.ok('Billing: posting the same charge again creates nothing (idempotent)', (r->>'charges')::int = 0, r::text);
  select id into ch from public.charges where tenancy_id = ta and period = '2026-12' and charge_type = 'rent';

  failed := false; begin insert into public.charges (org_id, tenancy_id, charge_type, period, amount, due_date, source) values (org_a, ta, 'rent', '2026-11', 1, '2026-11-05', 'manual'); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: charges can only be created through the billing functions', failed);
  failed := false; begin insert into public.ledger_entries (org_id, tenancy_id, kind, credit, effective_date) values (org_a, ta, 'payment', 1500000, current_date); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: nobody can write a ledger entry directly', failed);
  failed := false; begin update public.ledger_entries set debit = 1 where tenancy_id = ta; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Billing: ledger entries cannot be edited', failed);
  failed := false; begin delete from public.charges where id = ch; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Billing: charges cannot be deleted', failed);

  -- Manager (scoped to the property) may credit and waive, not write off
  perform pg_temp.act(mgr);
  perform public.make_adjustment(ta, 'waiver', 200000, ch, 'Broken window, agreed discount');
  select balance into b from public.tenancy_balances where tenancy_id = ta;
  perform pg_temp.ok('Billing: manager can waive part of a charge; balance drops by exactly that', b = 1300000, b::text);
  failed := false; begin perform public.make_adjustment(ta, 'write_off', 100000, ch, 'Trying to write off'); exception when others then failed := true; get stacked diagnostics msg = message_text; end;
  perform pg_temp.ok('Billing: only the owner can write off a debt', failed, msg);
  failed := false; begin perform public.make_adjustment(ta, 'waiver', 9900000, ch, 'Too much'); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: cannot waive more than is owed', failed);
  failed := false; begin perform public.make_adjustment(ta, 'waiver', 100, ch, ''); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: every adjustment needs a reason', failed);

  perform pg_temp.act(alice);
  perform public.make_adjustment(ta, 'credit_note', 2000000, null, 'Paid two months ahead');
  select balance into b from public.tenancy_balances where tenancy_id = ta;
  select status into msg from public.charges where id = ch;
  perform pg_temp.ok('Billing: a credit note pays off open charges and the rest is carried as credit', b = -700000 and msg = 'paid', b::text || ' ' || msg);

  -- Accountant: reads money, cannot change it
  perform pg_temp.act(acc);
  select count(*) into n from public.statement_lines where tenancy_id = ta;
  perform pg_temp.ok('Billing: accountant can read the statement', n = 3, n::text);
  failed := false; begin perform public.post_charges(org_a, '2026-11-30', 'manual', rent); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: accountant cannot post charges', failed);
  failed := false; begin perform public.make_adjustment(ta, 'credit_note', 100, null, 'Not allowed'); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: accountant cannot make credit notes', failed);

  -- Caretaker: never sees money (masterplan §5)
  perform pg_temp.act(care);
  select (select count(*) from public.charges where org_id = org_a) + (select count(*) from public.ledger_entries where org_id = org_a)
       + (select count(*) from public.invoices where org_id = org_a) + (select count(*) from public.invoice_summary where org_id = org_a)
       + (select count(*) from public.tenancy_balances where org_id = org_a) + (select count(*) from public.statement_lines where org_id = org_a)
       + (select count(*) from public.adjustments where org_id = org_a) into n;
  perform pg_temp.ok('Billing: caretaker sees no charges, invoices, balances or statements', n = 0, n::text);

  -- Passive owner of another property in the same org
  perform pg_temp.act(po);
  select count(*) into n from public.charges where tenancy_id = ta;
  perform pg_temp.ok('Billing: property owner cannot see money for a property that isn''t theirs', n = 0);

  -- Other organisation
  perform pg_temp.act(bob);
  select (select count(*) from public.charges where org_id = org_a) + (select count(*) from public.ledger_entries where org_id = org_a)
       + (select count(*) from public.invoices where org_id = org_a) + (select count(*) from public.billing_runs where org_id = org_a) into n;
  perform pg_temp.ok('Billing: other organisation sees none of it', n = 0);
  failed := false; begin perform public.post_charges(org_a, '2026-11-30', 'manual', rent); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: other organisation cannot post charges', failed);
  failed := false; begin perform public.make_adjustment(ta, 'credit_note', 100, null, 'Sneaky credit'); exception when others then failed := true; end;
  perform pg_temp.ok('Billing: other organisation cannot make adjustments', failed);
  failed := false; begin insert into public.recurring_charges (org_id, property_id, charge_type, amount) select org_a, id, 'garbage', 30000 from public.properties limit 1;
    get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Billing: other organisation cannot add recurring charges', failed);

  -- Anonymous
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  failed := false; begin select count(*) into n from public.charges; exception when others then failed := true; end;
  execute 'reset role';
  perform pg_temp.ok('Billing: signed-out visitors cannot read charges', failed);
end $$;

-- ── Stage 6: payments, matching queue, receipts, reversals ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  mgr uuid := (select id from auth.users where email = 'mgr@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  acc uuid := (select id from auth.users where email = 'acc@test.invalid');
  org_a uuid; ta uuid; tb2 uuid; p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid; n int; b bigint; b0 bigint; failed boolean; v text; code text; r record;
  pj jsonb := '{"amount": 2000000, "msisdn_hash": "hash-0712", "msisdn_last3": "678", "payer_name": "WANJIRU", "bill_ref": "SUN-B4", "paid_at": "2026-12-03T10:00:00+03:00", "channel": "c2b"}';
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select t.id into ta from public.tenancies t where t.org_id = org_a;
  -- a second tenancy in the other property, for splits
  insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day)
  select org_a, u.id, (select id from public.tenants where org_id = org_a limit 1), current_date, 2200000, 5
  from public.units u where u.org_id = org_a and u.unit_code <> 'SUN-B4' limit 1 returning id into tb2;
  perform pg_temp.act(alice);
  perform public.post_charges(org_a, '2026-12-31', 'manual', jsonb_build_array(
    jsonb_build_object('tenancy_id', ta, 'charge_type', 'rent', 'period', '2027-01', 'amount', 1500000, 'due_date', '2027-01-05', 'description', 'Rent Jan 2027', 'source', 'billing_run'),
    jsonb_build_object('tenancy_id', tb2, 'charge_type', 'rent', 'period', '2027-01', 'amount', 2200000, 'due_date', '2027-01-05', 'description', 'Rent Jan 2027', 'source', 'billing_run')));
  execute 'reset role';
  select balance into b0 from public.tenancy_balances where tenancy_id = ta;

  -- Ingestion (service) and duplicates
  p1 := public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "TST0000001"}');
  perform pg_temp.ok('Payments: a new M-Pesa payment is recorded and queued', p1 is not null
    and exists (select 1 from pgmq.q_payments_ingest where message ->> 'payment_id' = p1::text));
  perform pg_temp.ok('Payments: the same M-Pesa reference again is ignored (duplicate callback)',
    public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "tst0000001"}') is null
    and (select count(*) from public.payments where org_id = org_a and provider_ref = 'TST0000001') = 1);
  v := (public.auto_match_payment(p1, ta, 100) -> 0 ->> 'receipt');
  select balance into b from public.tenancy_balances where tenancy_id = ta;
  perform pg_temp.ok('Payments: auto-match credits the ledger, issues a receipt and queues the SMS',
    b = b0 - 2000000 and v ~ '^RCT-2026-[0-9]{6}$'
    and exists (select 1 from public.message_outbox where receipt_id = (select id from public.receipts where payment_id = p1) and status = 'queued'), v || ' balance ' || b);
  failed := false; begin perform public.auto_match_payment(p1, ta, 100); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: a payment can only be applied once', failed);
  select verify_code into code from public.receipts where payment_id = p1;

  -- Review queue and learning
  p2 := public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "TST0000002", "bill_ref": "rent", "msisdn_hash": "hash-mum", "amount": 500000}');
  perform public.queue_payment(p2, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'unit_code', 'SUN-B4', 'score', 60, 'reasons', jsonb_build_array('Payer name'))));
  perform pg_temp.ok('Payments: an unclear payment waits in the review queue with suggestions',
    (select match_status from public.payments where id = p2) = 'suggested' and exists (select 1 from public.unmatched_queue where payment_id = p2 and resolved_at is null));

  perform pg_temp.act(care);
  select (select count(*) from public.payments where org_id = org_a) + (select count(*) from public.receipts where org_id = org_a)
       + (select count(*) from public.unmatched_queue where org_id = org_a) + (select count(*) from public.message_outbox where org_id = org_a) into n;
  perform pg_temp.ok('Payments: caretaker sees no payments, receipts, queue or messages', n = 0, n::text);
  perform pg_temp.act(bob);
  select count(*) into n from public.payments where org_id = org_a;
  perform pg_temp.ok('Payments: other organisation sees none', n = 0);
  failed := false; begin perform public.assign_payment(p2, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'amount', 500000))); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: other organisation cannot assign', failed);
  perform pg_temp.act(acc);
  select count(*) into n from public.payments where org_id = org_a;
  failed := false; begin perform public.assign_payment(p2, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'amount', 500000))); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: accountant can see payments but not assign them', n >= 2 and failed, n::text);
  failed := false; begin perform public.auto_match_payment(p2, ta, 100); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: signed-in users cannot use the matcher''s functions', failed);
  failed := false; begin perform public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "FAKE000001"}'); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: signed-in users cannot inject M-Pesa payments', failed);
  failed := false; begin insert into public.payments (org_id, provider_ref, amount, paid_at, channel) values (org_a, 'X1234', 1, now(), 'c2b'); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: no direct inserts into payments', failed);
  failed := false; begin select count(*) into n from public.raw_mpesa_events; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Payments: raw M-Pesa events are not readable by users', failed);

  perform pg_temp.act(mgr);
  failed := false; begin perform public.assign_payment(p2, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'amount', 400000))); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: assigned parts must add up to the payment', failed);
  perform public.assign_payment(p2, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'amount', 500000)), 'Mum pays sometimes');
  perform pg_temp.ok('Payments: manager assigns from the queue; the phone is learned for next time',
    (select match_status from public.payments where id = p2) = 'manual'
    and exists (select 1 from public.payer_links where msisdn_hash = 'hash-mum' and tenancy_id = ta)
    and (select resolution from public.unmatched_queue where payment_id = p2) = 'assigned');
  failed := false; begin perform public.reverse_payment(p1, 'Customer reversal'); exception when others then failed := true; end;
  perform pg_temp.ok('Payments: only the owner can reverse a payment', failed);
  p3 := null; execute 'reset role';
  p3 := public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "TST0000003", "bill_ref": "XYZ", "msisdn_hash": "hash-stranger"}');
  perform public.queue_payment(p3, '[]');
  perform pg_temp.act(mgr);
  failed := false; begin perform public.mark_not_ours(p3, ''); exception when others then failed := true; end;
  perform public.mark_not_ours(p3, 'Wrong Paybill: refund via Safaricom');
  perform pg_temp.ok('Payments: "not ours" needs a note and leaves the ledger alone', failed and (select match_status from public.payments where id = p3) = 'not_ours'
    and not exists (select 1 from public.ledger_entries where payment_id = p3));

  -- Split (owner, across two properties)
  execute 'reset role';
  p4 := public.ingest_payment(org_a, null, null, pj || '{"provider_ref": "TST0000004", "amount": 3700000, "bill_ref": "B4 and A1"}');
  perform public.queue_payment(p4, '[]');
  perform pg_temp.act(alice);
  perform public.assign_payment(p4, jsonb_build_array(jsonb_build_object('tenancy_id', ta, 'amount', 1500000), jsonb_build_object('tenancy_id', tb2, 'amount', 2200000)));
  perform pg_temp.ok('Payments: one payment split across two units, a receipt for each',
    (select match_status from public.payments where id = p4) = 'split' and (select count(*) from public.receipts where payment_id = p4) = 2
    and (select balance from public.tenancy_balances where tenancy_id = tb2) = 0);

  -- Receipt check page and reversal
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  select * into r from public.verify_receipt(lower(code));
  execute 'reset role';
  perform pg_temp.ok('Receipts: public check shows number, amount and "valid"', r.valid and r.amount = 2000000 and r.property is not null, r.number);
  perform pg_temp.act(alice);
  select balance into b0 from public.tenancy_balances where tenancy_id = ta;
  perform public.reverse_payment(p1, 'M-Pesa reversal requested by customer');
  select balance into b from public.tenancy_balances where tenancy_id = ta;
  perform pg_temp.ok('Payments: reversal adds a debit; balance goes back up by exactly the payment', b = b0 + 2000000, b0 || ' → ' || b);
  perform pg_temp.ok('Payments: reversal reopens the charges it paid and the reversed credit is never reused',
    not exists (select 1 from public.charge_balances where outstanding < 0 or outstanding > amount)
    and (select coalesce(sum(outstanding), 0) from public.charge_balances where tenancy_id = ta)
        - (select coalesce(sum(l.credit - coalesce((select sum(a.amount) from public.allocations a where a.ledger_entry_id = l.id), 0)), 0)
           from public.ledger_entries l where l.tenancy_id = ta and l.credit > 0
             and not exists (select 1 from public.ledger_entries x where x.kind = 'reversal' and x.payment_id = l.payment_id and l.payment_id is not null))
      = b);
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  select * into r from public.verify_receipt(code);
  failed := false; begin select count(*) into n from public.payments; exception when others then failed := true; end;
  execute 'reset role';
  perform pg_temp.ok('Receipts: a reversed payment''s receipt shows as not valid', not r.valid);
  perform pg_temp.ok('Payments: signed-out visitors cannot read payments', failed);
  failed := false; begin update public.payments set amount = 1 where id = p1; exception when others then failed := true; end;
  perform pg_temp.ok('Payments: a payment''s amount can never be changed', failed);
  failed := false; begin delete from public.receipts where payment_id = p4; exception when others then failed := true; end;
  perform pg_temp.ok('Receipts: cannot be deleted', failed);
end $$;

-- ── Stage 7: messaging ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  acc uuid := (select id from auth.users where email = 'acc@test.invalid');
  org_a uuid; ta uuid; n int; failed boolean; v uuid;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select t.id into ta from public.tenancies t join public.units u on u.id = t.unit_id where t.org_id = org_a and u.unit_code = 'SUN-B4';
  perform pg_temp.act(alice);
  n := public.create_notice(org_a, null, null, 'Water', 'No water on Tuesday', '', null);
  perform pg_temp.ok('Messages: owner sends a notice to current tenants', n >= 1, n::text);
  v := public.create_payment_plan(ta, '[{"due_date": "2099-01-10", "amount": 100000}, {"due_date": "2099-02-10", "amount": 100000}]', '');
  perform pg_temp.ok('Messages: owner proposes a payment plan; the tenant is messaged', exists (select 1 from public.message_outbox where plan_id = v and kind = 'plan'));
  failed := false; begin perform public.create_payment_plan(ta, '[{"due_date": "2099-01-10", "amount": 1}, {"due_date": "2099-02-10", "amount": 1}]', ''); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: only one open plan per tenancy', failed);
  perform pg_temp.act(care);
  select (select count(*) from public.message_outbox where org_id = org_a) + (select count(*) from public.notices where org_id = org_a) + (select count(*) from public.payment_plans where org_id = org_a) into n;
  perform pg_temp.ok('Messages: caretaker sees no messages, notices or plans', n = 0, n::text);
  failed := false; begin perform public.create_notice(org_a, null, null, 'X', 'Hello there', '', null); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: caretaker cannot send notices', failed);
  perform pg_temp.act(acc);
  failed := false; begin perform public.send_reminder_now(ta); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: accountant cannot send reminders', failed);
  perform pg_temp.act(bob);
  select count(*) into n from public.message_outbox where org_id = org_a;
  failed := false; begin perform public.create_notice(org_a, null, null, 'X', 'Hello there', '', null); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: other organisation sees and sends nothing', n = 0 and failed);
  failed := false; begin perform public.queue_messages('[{"org_id": "00000000-0000-0000-0000-000000000000", "kind": "other", "template": "otp", "dedupe_key": "x"}]'); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: signed-in users cannot queue raw messages', failed);
  failed := false; begin perform public.claim_outbox(10); exception when others then failed := true; end;
  perform pg_temp.ok('Messages: signed-in users cannot claim the outbox', failed);
  execute 'reset role';
  n := public.queue_messages(jsonb_build_array(jsonb_build_object('org_id', org_a, 'tenancy_id', ta, 'kind', 'reminder', 'template', 'reminder_t0', 'dedupe_key', 'rem:test:0'),
                                               jsonb_build_object('org_id', org_a, 'tenancy_id', ta, 'kind', 'reminder', 'template', 'reminder_t0', 'dedupe_key', 'rem:test:0')));
  perform pg_temp.ok('Messages: the same reminder is only ever queued once', n = 1, n::text);
end $$;

-- ── Stage 8: tenant portal and STK ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  org_a uuid; ta uuid; tenant uuid; n int; failed boolean; v uuid;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select t.id, t.tenant_id into ta, tenant from public.tenancies t join public.units u on u.id = t.unit_id where t.org_id = org_a and u.unit_code = 'SUN-B4';
  -- as the portal service (database owner acting as itself): works
  n := public.portal_report_problem(tenant, ta, 'Leaking tap', '', '{}');
  perform pg_temp.ok('Portal: a tenant''s problem report becomes ticket #1', n = 1);
  failed := false; begin perform public.portal_report_problem(gen_random_uuid(), ta, 'Not mine', '', '{}'); exception when others then failed := true; end;
  perform pg_temp.ok('Portal: a tenant can only act on their own tenancy', failed);
  perform pg_temp.ok('Portal: sign-in codes limited to 3 per phone per hour',
    public.portal_otp_issue('ph', 'c1', tenant) and public.portal_otp_issue('ph', 'c2', tenant) and public.portal_otp_issue('ph', 'c3', tenant) and not public.portal_otp_issue('ph', 'c4', tenant));
  perform pg_temp.ok('Portal: wrong code fails, right code works once',
    public.portal_otp_verify('ph', 'nope') is null and public.portal_otp_verify('ph', 'c3') = tenant and public.portal_otp_verify('ph', 'c3') is null);
  -- signed-in users can't use any of it
  perform pg_temp.act(alice);
  failed := false; begin perform public.portal_update_details(tenant, 'sw', true, true, null); exception when others then failed := true; end;
  perform pg_temp.ok('Portal: landlords cannot call the tenant portal functions', failed);
  failed := false; begin perform public.stk_result('x', 0, 'ok', 'ABC123', 100, now(), null, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Portal: users cannot fake an M-Pesa prompt result', failed);
  select count(*) into n from public.tickets where org_id = org_a;
  perform pg_temp.ok('Portal: owner sees the tenant''s ticket', n = 1);
  perform pg_temp.act(care);
  select count(*) into n from public.tickets where org_id = org_a;
  perform pg_temp.ok('Portal: caretaker sees tickets for their property (they fix things)', n = 1);
  select count(*) into n from public.stk_requests where org_id = org_a;
  perform pg_temp.ok('Portal: caretaker sees no payment prompts', n = 0);
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  failed := false; begin perform public.portal_otp_verify('ph', 'c3'); exception when others then failed := true; end;
  execute 'reset role';
  perform pg_temp.ok('Portal: signed-out visitors cannot call portal functions directly', failed);
end $$;

-- ── Stage 9: operations ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  acc uuid := (select id from auth.users where email = 'acc@test.invalid');
  org_a uuid; u1 uuid; p1 uuid; ta uuid; r jsonb; rid uuid; k uuid; n int; failed boolean; msg text;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select u.id, u.property_id into u1, p1 from public.units u where u.org_id = org_a and u.unit_code = 'SUN-B4';
  select id into ta from public.tenancies where unit_id = u1 and status in ('active', 'notice') limit 1;
  perform pg_temp.act(alice);
  insert into public.tariffs (org_id, property_id, meter_type, rate_per_unit, fixed_fee) values (org_a, p1, 'water', 15000, 20000);
  perform pg_temp.act(care);
  r := public.save_reading(u1, 'water', '2026-01', 100, null, null, null);
  r := public.save_reading(u1, 'water', '2026-02', 112, null, null, null);
  rid := (r ->> 'id')::uuid;
  perform pg_temp.ok('Ops: caretaker records meter readings; consumption worked out', (r ->> 'consumption')::numeric = 12, r::text);
  failed := false; begin perform public.confirm_reading(rid); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: caretaker cannot confirm or bill a reading', failed);
  perform pg_temp.act(alice);
  perform public.confirm_reading((select id from public.meter_readings where unit_id = u1 and period = '2026-01'));
  r := public.confirm_reading(rid);
  perform pg_temp.ok('Ops: owner confirms → water charge 12 × 150 + 200 = KSh 2,000', (r ->> 'billed')::bigint = 200000
    and exists (select 1 from public.charges where tenancy_id = ta and source = 'meter' and amount = 200000), r::text);
  failed := false; begin perform public.confirm_reading(rid); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: a reading can only be billed once', failed);
  perform pg_temp.act(care);
  r := public.save_reading(u1, 'water', '2026-03', 100, null, null, null);
  perform pg_temp.ok('Ops: a reading lower than last month is flagged', r ->> 'flag' like 'Lower than last month%', r::text);
  n := public.create_ticket(u1, 'Broken window', '', '{}', 'normal');
  select id into k from public.tickets where org_id = org_a and number = n;
  failed := false; begin perform public.update_ticket(k, null, null, null, 50000, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: caretaker can log a ticket but not record its cost', n > 0 and failed);
  failed := false; begin perform public.update_ticket(k, 'done', null, null, null, null, null); exception when others then failed := true; get stacked diagnostics msg = message_text; end;
  perform pg_temp.ok('Ops: a ticket cannot be closed without an after photo', failed, msg);
  perform public.update_ticket(k, 'done', null, null, null, null, 'org/after.jpg');
  execute 'reset role'; -- the message log is visible to owners/managers only, so check as the database owner
  perform pg_temp.ok('Ops: with the after photo it closes, and the tenant is messaged', (select status from public.tickets where id = k) = 'done'
    and exists (select 1 from public.message_outbox where template = 'ticket_update' and tenancy_id = ta));
  perform pg_temp.act(care);
  select count(*) into n from public.deposit_entries where org_id = org_a;
  perform pg_temp.ok('Ops: caretaker sees no deposit entries', n = 0);
  perform pg_temp.act(alice);
  perform public.deposit_entry(ta, 'held', 1500000, '', null, null, null);
  failed := false; begin perform public.deposit_entry(ta, 'refunded', 1600000, '', null, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: deposit refunds can never exceed what is held', failed);
  failed := false; begin perform public.deposit_entry(ta, 'deduction', 1000, '', null, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: deductions need a reason', failed);
  failed := false; begin update public.deposit_entries set amount = 1 where tenancy_id = ta; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Ops: deposit entries cannot be edited', failed);
  insert into public.listings (org_id, unit_id, slug, title, rent, published) values (org_a, u1, 'test-listing-one', 'Test listing', 1500000, true), (org_a, u1, 'test-listing-two', 'Hidden listing', 1500000, false);
  perform pg_temp.act(acc);
  failed := false; begin perform public.save_reading(u1, 'water', '2026-04', 120, null, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: accountant cannot record readings', failed);
  perform pg_temp.act(bob);
  select (select count(*) from public.meter_readings where org_id = org_a) + (select count(*) from public.tickets where org_id = org_a) + (select count(*) from public.listings where org_id = org_a) into n;
  failed := false; begin perform public.save_reading(u1, 'water', '2026-05', 130, null, null, null); exception when others then failed := true; end;
  perform pg_temp.ok('Ops: other organisation sees none of it and can''t record readings', n = 0 and failed);
  execute 'reset role'; perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  select count(*) into n from public.listing_by_slug('test-listing-one');
  select n + count(*) * 10 into n from public.listing_by_slug('test-listing-two');
  execute 'reset role';
  perform pg_temp.ok('Ops: public listing pages show published listings only', n = 1, n::text);
end $$;

-- ── Stage 10: owners, expenses, statements, tax ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  mgr uuid := (select id from auth.users where email = 'mgr@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  po uuid := (select id from auth.users where email = 'po@test.invalid');
  org_a uuid; o1 uuid; p2 uuid; k uuid; v uuid; n int; failed boolean;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select owner_id into o1 from public.memberships where user_id = po and org_id = org_a;
  select id into p2 from public.properties where org_id = org_a and owner_id = o1 limit 1;
  perform pg_temp.act(alice);
  v := public.create_expense(p2, 'repairs', 'Big job', 5000000, null);
  perform pg_temp.ok('Owners: an expense over the threshold on an owner''s property waits for approval', (select status from public.expenses where id = v) = 'pending');
  perform pg_temp.act(mgr);
  failed := false; begin perform public.decide_expense(v, true, ''); exception when others then failed := true; end;
  perform pg_temp.ok('Owners: a manager cannot approve on the owner''s behalf', failed);
  perform pg_temp.act(po);
  failed := false; begin perform public.decide_expense(v, false, ''); exception when others then failed := true; end;
  perform public.decide_expense(v, true, 'OK');
  perform pg_temp.ok('Owners: the property owner approves (declining needs a reason)', failed and (select status from public.expenses where id = v) = 'approved');
  perform pg_temp.act(alice);
  n := public.create_ticket((select id from public.units where property_id = p2 limit 1), 'Gate motor', '', '{}', 'normal');
  select id into k from public.tickets where org_id = org_a and number = n;
  perform public.update_ticket(k, null, null, null, 250000, null, null);
  perform pg_temp.ok('Owners: recording a repair cost creates the expense', exists (select 1 from public.expenses where ticket_id = k and amount = 250000));
  v := public.save_owner_statement(org_a, o1, '2026-10', '{"gross": 100000, "commission": 8000, "expenses": 0, "carriedIn": 0, "due": 92000, "remit": 92000, "carryOut": 0}');
  perform public.mark_remitted(v, 'QKL123');
  failed := false; begin perform public.save_owner_statement(org_a, o1, '2026-10', '{"gross": 1, "commission": 0, "expenses": 0, "carriedIn": 0, "due": 1, "remit": 1, "carryOut": 0}'); exception when others then failed := true; end;
  perform pg_temp.ok('Owners: a remitted statement is final', failed);
  perform pg_temp.act(po);
  select count(*) into n from public.owner_statements where org_id = org_a;
  perform pg_temp.ok('Owners: the owner sees their own statement', n = 1);
  perform pg_temp.act(care);
  select (select count(*) from public.owner_statements where org_id = org_a) + (select count(*) from public.expenses where org_id = org_a)
       + (select count(*) from public.tax_filings where org_id = org_a) + (select count(*) from public.cash_received where org_id = org_a) into n;
  perform pg_temp.ok('Owners: caretaker sees no statements, expenses, filings or cash', n = 0, n::text);
  perform pg_temp.act(bob);
  select count(*) into n from public.owner_statements where org_id = org_a;
  failed := false; begin perform public.mark_tax_filed(org_a, null, '2026-10', 1, 1, 'XYZ123'); exception when others then failed := true; end;
  perform pg_temp.ok('Owners: other organisation sees nothing and cannot file', n = 0 and failed);
  failed := false; begin insert into public.tax_config (effective_from, rate_bp, due_day, band_min, band_max, non_resident_rate_bp) values (current_date, 1, 1, 1, 2, 1); exception when others then failed := true; end;
  perform pg_temp.ok('Tax: landlords cannot change the tax configuration', failed);
  execute 'reset role';
end $$;

-- ── Stage 11: subscriptions and read-only mode ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  org_a uuid; ta uuid; p uuid; n int; failed boolean; msg text;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  perform pg_temp.ok('Plans: a new organisation starts free', (select status from public.subscriptions where org_id = org_a) in ('free', 'trial'));
  update public.subscriptions set status = 'free', trial_ends_on = null where org_id = org_a;
  select t.id into ta from public.tenancies t join public.units u on u.id = t.unit_id where t.org_id = org_a and u.unit_code = 'SUN-B4';
  p := public.ingest_payment(org_a, null, null, '{"provider_ref": "SUBTEST001", "amount": 100, "paid_at": "2026-12-01T10:00:00+03:00", "channel": "c2b", "bill_ref": "SUN-B4"}');
  perform public.auto_match_payment(p, ta, 100);
  perform pg_temp.ok('Plans: the first auto-matched payment starts the trial', (select status from public.subscriptions where org_id = org_a) = 'trial'
    and (select trial_ends_on from public.subscriptions where org_id = org_a) = (now() at time zone 'Africa/Nairobi')::date + 30);
  perform public.subscription_apply(org_a, 'read_only', jsonb_build_object('period', '2026-12', 'plan', 'starter', 'units', 2, 'unit_price', 8000, 'amount', 80000, 'issued_on', '2026-12-01', 'due_date', '2026-12-08'));
  perform pg_temp.act(alice);
  failed := false; begin insert into public.tenants (org_id, full_name) values (org_a, 'Blocked Tenant'); exception when others then failed := true; get stacked diagnostics msg = message_text; end;
  perform pg_temp.ok('Plans: read-only blocks landlords from changing data', failed and msg like '%read-only%', msg);
  failed := false; begin perform public.create_notice(org_a, null, null, 'Hi', 'Hello all', '', null); exception when others then failed := true; end;
  perform pg_temp.ok('Plans: read-only blocks notices too', failed);
  select count(*) into n from public.rentife_invoices where org_id = org_a;
  perform pg_temp.ok('Plans: the owner sees Rentife invoices', n = 1);
  failed := false; begin update public.subscriptions set status = 'active' where org_id = org_a; get diagnostics n = row_count; failed := n = 0; exception when others then failed := true; end;
  perform pg_temp.ok('Plans: landlords cannot change their own subscription', failed);
  execute 'reset role';
  p := public.ingest_payment(org_a, null, null, '{"provider_ref": "SUBTEST002", "amount": 100, "paid_at": "2026-12-02T10:00:00+03:00", "channel": "c2b", "bill_ref": "SUN-B4"}');
  perform public.auto_match_payment(p, ta, 100);
  perform pg_temp.ok('Plans: while read-only, tenant payments are still recorded, matched and receipted', exists (select 1 from public.receipts where payment_id = p));
  perform pg_temp.act(care);
  select count(*) into n from public.rentife_invoices where org_id = org_a;
  perform pg_temp.ok('Plans: caretaker sees no Rentife invoices', n = 0);
  execute 'reset role';
  perform public.rentife_invoice_paid((select id from public.rentife_invoices where org_id = org_a), 'manual', 'TEST-REF');
  perform pg_temp.ok('Plans: paying the invoice restores the account at once', (select status from public.subscriptions where org_id = org_a) = 'active');
  perform pg_temp.act(alice);
  insert into public.tenants (org_id, full_name) values (org_a, 'Allowed Again');
  perform pg_temp.ok('Plans: after restoring, landlords can change data again', exists (select 1 from public.tenants where full_name = 'Allowed Again'));
  execute 'reset role';
end $$;

-- ── Stage 12: mobile app (push tokens, push queue, caretaker inspections) ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  care uuid := (select id from auth.users where email = 'care@test.invalid');
  org_a uuid; ta uuid; pay uuid; ins uuid; n int; failed boolean; nm text; uc text;
begin
  execute 'reset role';
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  update public.subscriptions set status = 'active' where org_id = org_a;
  perform pg_temp.act(alice);
  perform public.register_push_token('ExponentPushToken[aliceDevice0001]', 'android');
  select count(*) into n from public.push_tokens;
  perform pg_temp.ok('Push: a signed-in owner registers their phone and sees only their own token', n = 1);
  failed := false; begin perform public.register_push_token('not-a-token', 'android'); exception when others then failed := true; end;
  perform pg_temp.ok('Push: malformed tokens are refused', failed);
  failed := false; begin select count(*) into n from public.push_queue; exception when others then failed := true; end;
  perform pg_temp.ok('Push: landlords cannot read the push queue', failed);
  failed := false; begin perform * from public.claim_push(10); exception when others then failed := true; end;
  perform pg_temp.ok('Push: only the jobs service can send pushes', failed);
  perform pg_temp.act(bob);
  select count(*) into n from public.push_tokens;
  perform pg_temp.ok('Push: another organisation sees no tokens', n = 0);
  perform pg_temp.act(care);
  perform public.register_push_token('ExponentPushToken[careDevice00001]', 'android');
  execute 'reset role';
  -- A payment is matched in Alice's organisation: owner notified, caretaker never (no money for caretakers), Bob never.
  select t.id into ta from public.tenancies t join public.units u on u.id = t.unit_id
    where t.org_id = org_a and t.status = 'active' and u.property_id = any((select property_scope from public.memberships where org_id = org_a and user_id = care)::uuid[]) limit 1;
  insert into public.payments (org_id, provider_ref, amount, paid_at, channel) values (org_a, 'PUSHTEST1', 150000, now(), 'c2b') returning id into pay;
  update public.payments set match_status = 'auto_matched', matched_tenancy_id = ta, match_confidence = 100 where id = pay;
  perform pg_temp.ok('Push: a matched payment is queued for the owner', exists (select 1 from public.push_queue where payment_id = pay and user_id = alice and title = 'KSh 1,500 received'));
  perform pg_temp.ok('Push: never for caretakers or other organisations', not exists (select 1 from public.push_queue where payment_id = pay and user_id in (care, bob)));
  -- Inspections: caretakers (property in scope) see the unit but not the tenant's name.
  insert into public.inspections (org_id, tenancy_id, kind, template, status) values (org_a, ta, 'routine', '1br', 'scheduled') returning id into ins;
  perform pg_temp.act(care);
  select unit_code, tenant_name into uc, nm from public.inspection_board where id = ins;
  perform pg_temp.ok('Inspections: caretakers see inspections in their properties (unit shown)', uc is not null and exists (select 1 from public.inspections where id = ins));
  perform pg_temp.ok('Inspections: …but not the tenant’s name', nm is null);
  perform pg_temp.act(alice);
  select tenant_name into nm from public.inspection_board where id = ins;
  perform pg_temp.ok('Inspections: owners see the tenant’s name', nm is not null);
  perform pg_temp.act(bob);
  select count(*) into n from public.inspection_board where org_id = org_a;
  perform pg_temp.ok('Inspections: another organisation sees none', n = 0);
  execute 'reset role';
end $$;

-- ── Stage 13: privacy, devices and health ──
do $$
declare
  alice uuid := (select id from auth.users where email = 'alice@test.invalid');
  bob uuid := (select id from auth.users where email = 'bob@test.invalid');
  n int; failed boolean; isnew boolean; tid uuid; org_a uuid;
begin
  execute 'reset role';
  perform pg_temp.act(alice);
  select public.note_device(repeat('a', 64), 'Chrome on Android') into isnew;
  perform pg_temp.ok('Devices: the first device ever is remembered without an alert', isnew = false);
  select public.note_device(repeat('a', 64), 'Chrome on Android') into isnew;
  perform pg_temp.ok('Devices: a known device raises no alert', isnew = false);
  select public.note_device(repeat('b', 64), 'Firefox on Windows') into isnew;
  perform pg_temp.ok('Devices: a new device raises a “new sign-in” alert', isnew = true);
  perform pg_temp.act(bob);
  select count(*) into n from public.known_devices;
  perform pg_temp.ok('Devices: nobody sees another person’s devices', n = 0);
  failed := false; begin perform public.privacy_export((select id from public.tenants limit 1)); exception when others then failed := true; end;
  perform pg_temp.ok('Privacy: landlords cannot call the staff export', failed);
  failed := false; begin perform public.privacy_erase((select id from public.tenants limit 1), null); exception when others then failed := true; end;
  perform pg_temp.ok('Privacy: landlords cannot call the staff erase', failed);
  failed := false; begin select count(*) into n from public.privacy_requests; exception when others then failed := true; end;
  perform pg_temp.ok('Privacy: landlords cannot read the request log', failed);
  failed := false; begin perform public.platform_health(); exception when others then failed := true; end;
  perform pg_temp.ok('Health: only the jobs service reads platform health', failed);
  failed := false; begin perform public.job_heartbeat('tick', '{}'); exception when others then failed := true; end;
  perform pg_temp.ok('Health: landlords cannot fake a job heartbeat', failed);
  execute 'reset role';
  -- Staff erase (run here as the service): refused while the tenant has a live tenancy; works after move-out and zero balance.
  select o.id into org_a from public.organisations o join public.memberships m on m.org_id = o.id where m.user_id = alice and o.name = 'Mwangaza Homes';
  select t.tenant_id into tid from public.tenancies t where t.org_id = org_a and t.status = 'active' limit 1;
  failed := false; begin perform public.privacy_erase(tid, null); exception when others then failed := true; end;
  perform pg_temp.ok('Privacy: erase refused while the tenant still lives there', failed);
  insert into public.tenants (org_id, full_name, phones, email) values (org_a, 'Former Tenant', array['+254711000999'], 'former@test.invalid') returning id into tid;
  perform public.privacy_erase(tid, null);
  perform pg_temp.ok('Privacy: erase removes name, phones and email of a former tenant', (select full_name = 'Erased tenant' and phones = '{}' and email is null and archived_at is not null from public.tenants where id = tid));
  perform pg_temp.ok('Privacy: export returns the tenant’s data', (public.privacy_export(tid) -> 'tenant' ->> 'full_name') = 'Erased tenant');
end $$;

select n, check_name, ok, detail from results order by n;
rollback;
