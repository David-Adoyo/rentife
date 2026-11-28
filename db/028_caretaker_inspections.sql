-- Fix (found in Stage 12 testing): caretakers could not see inspections. The in_select policy looked the tenancy up
-- under the caller's own RLS, and caretakers may not read tenancies, so every row was hidden, although
-- save_inspection already lets caretakers fill them in. The property check now runs in a definer function, and
-- inspection_board gives the unit and property (and the tenant's name only to roles that may see tenants).

create or replace function app.can_see_tenancy_property(p_tenancy uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenancies t join public.units u on u.id = t.unit_id
                 where t.id = p_tenancy and app.can_see_property(t.org_id, u.property_id))
$$;
revoke all on function app.can_see_tenancy_property(uuid) from public, anon;
grant execute on function app.can_see_tenancy_property(uuid) to authenticated;

drop policy if exists in_select on public.inspections;
create policy in_select on public.inspections for select to authenticated using (app.can_see_tenancy_property(tenancy_id));

create or replace view public.inspection_board with (security_barrier = true) as
  select i.id, i.org_id, i.tenancy_id, i.kind, i.status, i.scheduled_for, i.template, i.items, i.completed_at, i.tenant_ack_at,
         u.unit_code, p.name as property_name,
         case when app.has_role(i.org_id, array['owner', 'manager', 'accountant', 'passive_owner']::public.member_role[]) then tn.full_name end as tenant_name
  from public.inspections i
  join public.tenancies t on t.id = i.tenancy_id
  join public.units u on u.id = t.unit_id
  join public.properties p on p.id = u.property_id
  join public.tenants tn on tn.id = t.tenant_id
  where app.can_see_property(i.org_id, u.property_id);
revoke all on public.inspection_board from anon, public;
grant select on public.inspection_board to authenticated;
