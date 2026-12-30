-- Staff can void a referral credit that was obtained through misuse (Terms 8.3), before it is used.
-- Only pending or earned referrals can be voided; applied ones are history. Every void is in the admin audit log.
alter table public.referrals add column if not exists voided_at timestamptz;
alter table public.referrals add column if not exists void_reason text;

create or replace function public.admin_void_referral(p_id uuid, p_reason text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_reason is null or length(trim(p_reason)) < 5 then raise exception 'A reason is required'; end if;
  update public.referrals set status = 'void', voided_at = now(), void_reason = trim(p_reason)
    where id = p_id and status in ('pending', 'earned');
  get diagnostics n = row_count;
  return n = 1;
end $$;
revoke all on function public.admin_void_referral(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_void_referral(uuid, text) to rentife_admin_app;
