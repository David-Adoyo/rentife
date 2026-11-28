-- Stage 10 reports: when each rent charge was fully paid (date of the payment that cleared it), for punctuality.
create or replace view public.rent_punctuality with (security_invoker = true) as
  select c.id charge_id, c.org_id, c.tenancy_id, u.property_id, c.period, c.due_date, c.amount, c.status,
         case when c.status = 'paid' then (select max(l.effective_date) from public.allocations a join public.ledger_entries l on l.id = a.ledger_entry_id
                                            where a.charge_id = c.id and a.amount > 0) end as paid_on
  from public.charges c join public.tenancies t on t.id = c.tenancy_id join public.units u on u.id = t.unit_id
  where c.charge_type = 'rent' and app.can_see_tenancy_money(c.tenancy_id);
grant select on public.rent_punctuality to authenticated;
