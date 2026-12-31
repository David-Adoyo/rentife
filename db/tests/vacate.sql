-- Declaring a unit vacated (db/037). Appended after rls.sql's helpers, inside one transaction that rolls back.
do $$
declare
  own uuid := gen_random_uuid(); care uuid := gen_random_uuid(); care_other uuid := gen_random_uuid(); acc uuid := gen_random_uuid(); stranger uuid := gen_random_uuid();
  org_a uuid; org_x uuid; p1 uuid; p2 uuid; u1 uuid; u2 uuid; u3 uuid; t1 uuid; t2 uuid; t3 uuid; ten1 uuid; ten2 uuid; ten3 uuid; failed boolean; v text; n int;
begin
  insert into auth.users (id, email, aud, role) values
    (own, 'vac-own@test.invalid', 'authenticated', 'authenticated'), (care, 'vac-care@test.invalid', 'authenticated', 'authenticated'),
    (care_other, 'vac-care2@test.invalid', 'authenticated', 'authenticated'), (acc, 'vac-acc@test.invalid', 'authenticated', 'authenticated'),
    (stranger, 'vac-x@test.invalid', 'authenticated', 'authenticated');

  perform pg_temp.act(own);
  org_a := public.create_organisation('Vacate Homes', 'individual', 'Vera Owner');
  insert into public.properties (org_id, name, code_prefix) values (org_a, 'Vacate Court', 'VAC') returning id into p1;
  insert into public.properties (org_id, name, code_prefix) values (org_a, 'Other Court', 'OTH') returning id into p2;
  insert into public.units (org_id, property_id, label, unit_code, rent_amount) values (org_a, p1, 'A1', '', 1000000) returning id into u1;
  insert into public.units (org_id, property_id, label, unit_code, rent_amount) values (org_a, p1, 'A2', '', 1000000) returning id into u2;
  insert into public.units (org_id, property_id, label, unit_code, rent_amount) values (org_a, p2, 'B1', '', 1000000) returning id into u3;
  insert into public.tenants (org_id, full_name, phones) values (org_a, 'Tenant One', array['+254711000001']) returning id into ten1;
  insert into public.tenants (org_id, full_name, phones) values (org_a, 'Tenant Two', array['+254711000002']) returning id into ten2;
  insert into public.tenants (org_id, full_name, phones) values (org_a, 'Tenant Three', array['+254711000003']) returning id into ten3;
  insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_a, u1, ten1, current_date - 60, 1000000, 5) returning id into t1;
  insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_a, u2, ten2, current_date - 60, 1000000, 5) returning id into t2;
  insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, due_day) values (org_a, u3, ten3, current_date - 60, 1000000, 5) returning id into t3;
  perform pg_temp.act(stranger); org_x := public.create_organisation('Stranger Lets', 'individual', 'Sam Stranger');

  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, property_scope) values (org_a, care, 'caretaker', array[p1]);
  insert into public.memberships (org_id, user_id, role, property_scope) values (org_a, care_other, 'caretaker', array[p2]);
  insert into public.memberships (org_id, user_id, role) values (org_a, acc, 'accountant');
  -- A reminder already queued for tenant one, and one already sent.
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, scheduled_for, status)
    values (org_a, t1, ten1, 'reminder', 'reminder_t0', now() + interval '2 hours', 'queued'),
           (org_a, t1, ten1, 'reminder', 'reminder_t_minus_3', now() - interval '3 days', 'sent');

  -- Caretaker in scope can declare the unit vacated.
  perform pg_temp.act(care);
  perform public.vacate_unit(u1, null);
  execute 'reset role';
  perform pg_temp.ok('Vacate: a caretaker can declare a unit in their property vacated',
    (select status::text from public.tenancies where id = t1) = 'ended' and (select end_date from public.tenancies where id = t1) = (now() at time zone 'Africa/Nairobi')::date);
  perform pg_temp.ok('Vacate: the unit turns vacant', (select status::text from public.units where id = u1) = 'vacant');
  perform pg_temp.ok('Vacate: messages still queued for the tenant who left are cancelled',
    (select status from public.message_outbox where tenancy_id = t1 and template = 'reminder_t0') = 'cancelled');
  perform pg_temp.ok('Vacate: messages already sent are left as they were',
    (select status from public.message_outbox where tenancy_id = t1 and template = 'reminder_t_minus_3') = 'sent');
  perform pg_temp.ok('Vacate: the vacated unit is no longer counted for the Rentife invoice',
    (select count(*) from public.units where org_id = org_a and status in ('occupied', 'notice') and archived_at is null) = 2);

  -- Doing it again: nothing to vacate.
  perform pg_temp.act(care);
  failed := false; begin perform public.vacate_unit(u1, null); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: a unit with no current tenant can''t be vacated again', failed);

  -- Caretaker of another property: refused.
  perform pg_temp.act(care_other);
  failed := false; begin perform public.vacate_unit(u2, null); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: a caretaker can''t vacate a unit outside their properties', failed);

  -- Accountant: refused (not owner, manager or caretaker).
  perform pg_temp.act(acc);
  failed := false; begin perform public.vacate_unit(u2, null); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: an accountant can''t vacate a unit', failed);

  -- Another organisation: refused.
  perform pg_temp.act(stranger);
  failed := false; begin perform public.vacate_unit(u2, null); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: someone from another organisation can''t vacate a unit', failed);

  -- Dates: not in the future, not before move-in.
  perform pg_temp.act(own);
  failed := false; begin perform public.vacate_unit(u2, current_date + 5); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: the move-out date can''t be in the future', failed);
  failed := false; begin perform public.vacate_unit(u2, current_date - 90); exception when others then failed := true; end;
  perform pg_temp.ok('Vacate: the move-out date can''t be before move-in', failed);

  -- Owner with a past date.
  perform public.vacate_unit(u2, current_date - 10);
  execute 'reset role';
  perform pg_temp.ok('Vacate: the owner can vacate with a past move-out date',
    (select status::text = 'ended' and end_date = current_date - 10 from public.tenancies where id = t2));
  perform pg_temp.ok('Vacate: other units are untouched', (select status::text from public.tenancies where id = t3) = 'active');
  perform pg_temp.ok('Vacate: anonymous visitors can''t call it', not has_function_privilege('anon', 'public.vacate_unit(uuid,date)', 'execute'));
end $$;
