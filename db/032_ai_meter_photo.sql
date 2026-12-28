-- Meter-photo reading (Claude vision) never ran: ai_usage only accepted 'register_photo', and use_ai_quota
-- only allowed owners and managers, while caretakers are the ones doing meter rounds.
alter table public.ai_usage drop constraint if exists ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check check (feature in ('register_photo', 'meter_photo'));

-- Counts one use and says whether it is within today's cap.
-- Register import: owners and managers. Meter photos: anyone who may take meter readings (also caretakers).
create or replace function public.use_ai_quota(p_org uuid, p_feature text, p_daily_limit int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if p_feature = 'meter_photo' then
    if not app.has_role(p_org, array['owner', 'manager', 'caretaker']::public.member_role[]) then raise exception 'Not allowed'; end if;
  elsif not app.has_role(p_org, array['owner', 'manager']::public.member_role[]) then raise exception 'Not allowed'; end if;
  insert into public.ai_usage (org_id, feature, count) values (p_org, p_feature, 1)
  on conflict (org_id, day, feature) do update set count = public.ai_usage.count + 1
  returning count into v_count;
  return v_count <= p_daily_limit;
end $$;
revoke all on function public.use_ai_quota(uuid, text, int) from public, anon;
grant execute on function public.use_ai_quota(uuid, text, int) to authenticated;
