-- 037: Declare a unit vacated, from the unit itself, by the owner, a manager or the caretaker.
-- Ends the unit's live tenancy (the unit turns vacant through tenancy_status_sync, and the audit trigger logs who did it),
-- and cancels the messages still queued for that tenancy, so the tenant who left gets no more reminders or notices.
-- Rent stops after the end date (billing never charges past end_date), reminders and broadcasts already skip ended
-- tenancies, and Rentife's own invoice counts only occupied and notice units on the day it is issued: from the next
-- invoice, a vacated unit is not billed.
-- Caretakers may not otherwise write tenancies (RLS: owners and managers only), so this is a narrow security-definer
-- function: it can only end a tenancy, in a property the caller can see, never edit money or tenants.

create or replace function public.vacate_unit(p_unit uuid, p_end date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u public.units; t public.tenancies; v_end date := coalesce(p_end, (now() at time zone 'Africa/Nairobi')::date);
begin
  select * into u from public.units where id = p_unit and archived_at is null;
  if u.id is null
     or not app.has_role(u.org_id, array['owner', 'manager', 'caretaker']::public.member_role[])
     or not app.can_see_property(u.org_id, u.property_id) then
    raise exception 'You don''t have permission to change this unit.' using errcode = '42501';
  end if;
  select * into t from public.tenancies where unit_id = u.id and status in ('active', 'notice') for update;
  if t.id is null then raise exception 'This unit has no current tenant.' using errcode = 'P0002'; end if;
  if v_end > (now() at time zone 'Africa/Nairobi')::date then raise exception 'The move-out date can''t be in the future.' using errcode = '22023'; end if;
  if v_end < t.start_date then raise exception 'The move-out date is before the tenant moved in (%).', t.start_date using errcode = '22023'; end if;

  update public.tenancies set status = 'ended', end_date = v_end where id = t.id;
  update public.message_outbox set status = 'cancelled' where tenancy_id = t.id and status = 'queued';
  return t.id;
end $$;

revoke all on function public.vacate_unit(uuid, date) from public, anon;
grant execute on function public.vacate_unit(uuid, date) to authenticated;
