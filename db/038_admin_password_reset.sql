-- 038: "Forgot password" for staff, and the admin invite tool (scripts/admin-invite.mts).
-- admin_invites now holds two kinds of one-time link:
--   invite  set a password and connect an authenticator (new admins; an admin who lost their phone). Made only by the
--           invite tool, which needs the database owner connection. Lasts 24 hours.
--   reset   "Forgot password" from the sign-in page: emailed to the admin, lasts 1 hour. It sets a new password but
--           keeps the authenticator, and asks for its current code; an account that never connected one does the
--           full set-up instead (email is its only check anyway).
alter table rentife.admin_invites add column if not exists purpose text not null default 'invite';
alter table rentife.admin_invites drop constraint if exists admin_invites_purpose_check;
alter table rentife.admin_invites add constraint admin_invites_purpose_check check (purpose in ('invite', 'reset'));
create index if not exists admin_invites_admin_recent on rentife.admin_invites (admin_id, created_at desc);

-- The admin app may create reset links (never invites: the app code only ever inserts purpose 'reset').
grant insert (token_hash, admin_id, expires_at, purpose) on rentife.admin_invites to rentife_admin_app;

-- Enforced in the database too: through the app's own login, only reset links, only for an existing admin, at most 1 hour.
create or replace function rentife.admin_invites_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'rentife_admin_app' then
    if new.purpose <> 'reset' then raise exception 'The admin app can only create password-reset links' using errcode = '42501'; end if;
    if new.expires_at > now() + interval '65 minutes' then raise exception 'Reset links last at most 1 hour' using errcode = '22023'; end if;
  end if;
  return new;
end $$;
drop trigger if exists admin_invites_guard on rentife.admin_invites;
create trigger admin_invites_guard before insert on rentife.admin_invites for each row execute function rentife.admin_invites_guard();
