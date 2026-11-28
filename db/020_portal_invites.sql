-- Stage 8: send tenants their portal link (welcome message, masterplan §7.7). One per tenant per day.
create or replace function public.send_portal_links(p_org uuid, p_tenant uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.has_role(p_org, array['owner', 'manager']::public.member_role[]) then raise exception 'Not allowed'; end if;
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, dedupe_key)
  select p_org, t.id, t.tenant_id, 'welcome', 'welcome', 'welcome:' || t.tenant_id || ':' || to_char(now() at time zone 'Africa/Nairobi', 'YYYYMMDD')
  from public.tenancies t join public.units u on u.id = t.unit_id
  where t.org_id = p_org and t.status in ('active', 'notice') and (p_tenant is null or t.tenant_id = p_tenant) and app.can_see_property(p_org, u.property_id)
  on conflict (org_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.send_portal_links(uuid, uuid) from public, anon;
grant execute on function public.send_portal_links(uuid, uuid) to authenticated;
