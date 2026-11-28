-- Stage 12: the Expo app for landlords and caretakers (masterplan §17 Stage 12).
-- The app signs in with Supabase Auth and calls /api/mobile/* with its access token, so every read and change runs
-- under the same RLS and database functions as the web app. This file adds push notifications for new payments.

create table if not exists public.push_tokens (
  token text primary key check (token ~ '^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  disabled_at timestamptz             -- set when Expo says the device is no longer registered
);
create index if not exists push_tokens_user on public.push_tokens (user_id) where disabled_at is null;

-- One row per notification per person; the 2-minute job sends them through Expo's push service.
create table if not exists public.push_queue (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid references public.payments(id),
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  status text not null default 'queued' check (status in ('queued', 'sent', 'simulated', 'no_device', 'failed')),
  error text,
  unique (user_id, payment_id)
);
create index if not exists push_queue_due on public.push_queue (created_at) where status = 'queued';

alter table public.push_tokens enable row level security;
alter table public.push_tokens force row level security;
alter table public.push_queue enable row level security;
alter table public.push_queue force row level security;
revoke all on public.push_tokens, public.push_queue from anon, public, authenticated;
grant select, delete on public.push_tokens to authenticated;
drop policy if exists pt_own on public.push_tokens;
create policy pt_own on public.push_tokens for all to authenticated using (user_id = auth.uid());

-- Register this device for the signed-in person (a token moves to whoever signed in on the phone last).
create or replace function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not allowed'; end if;
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, last_seen_at = now(), disabled_at = null;
end $$;
create or replace function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_tokens where token = p_token and user_id = auth.uid() $$;
revoke all on function public.register_push_token, public.unregister_push_token from public, anon;
grant execute on function public.register_push_token, public.unregister_push_token to authenticated;

-- New payment → notify owners and managers who can see it (property scope respected; caretakers never get money).
create or replace function app.queue_payment_push() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_prop uuid; v_unit text; v_name text; v_title text; v_body text;
begin
  if old.match_status <> 'pending' or new.match_status not in ('auto_matched', 'suggested', 'unmatched') then return new; end if;
  select u.property_id, u.unit_code, tn.full_name into v_prop, v_unit, v_name
  from public.tenancies t join public.units u on u.id = t.unit_id join public.tenants tn on tn.id = t.tenant_id where t.id = new.matched_tenancy_id;
  if new.match_status = 'auto_matched' then
    v_title := 'KSh ' || to_char(new.amount / 100, 'FM999,999,990') || ' received';
    v_body := coalesce(v_name, 'A tenant') || coalesce(' · ' || v_unit, '') || '. Receipt sent.';
  else
    v_title := 'Payment to check: KSh ' || to_char(new.amount / 100, 'FM999,999,990');
    v_body := 'Rentife isn''t sure who paid (' || coalesce(nullif(new.bill_ref, ''), 'no account number') || '). Tap to review.';
  end if;
  insert into public.push_queue (org_id, user_id, payment_id, title, body, data)
  select new.org_id, m.user_id, new.id, v_title, v_body,
         jsonb_build_object('type', case when new.match_status = 'auto_matched' then 'payment' else 'review' end, 'payment_id', new.id, 'org_id', new.org_id)
  from public.memberships m
  where m.org_id = new.org_id and m.role in ('owner', 'manager')
    and (m.property_scope is null or (v_prop is not null and v_prop = any(m.property_scope)))
    and exists (select 1 from public.push_tokens pt where pt.user_id = m.user_id and pt.disabled_at is null)
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists queue_payment_push on public.payments;
create trigger queue_payment_push after update of match_status on public.payments for each row execute function app.queue_payment_push();

-- Sending (jobs service only): claim a batch with the device tokens, then record the outcome.
create or replace function public.claim_push(p_limit int) returns table (id bigint, tokens text[], title text, body text, data jsonb, is_demo boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  return query
  with c as (select q.id from public.push_queue q where q.status = 'queued' order by q.id limit p_limit for update skip locked)
  select q.id, array(select pt.token from public.push_tokens pt where pt.user_id = q.user_id and pt.disabled_at is null), q.title, q.body, q.data, o.is_demo
  from public.push_queue q join c on c.id = q.id join public.organisations o on o.id = q.org_id;
end $$;
create or replace function public.push_result(p_id bigint, p_status text, p_error text, p_dead_tokens text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.push_queue set status = p_status, error = p_error, sent_at = now() where id = p_id and status = 'queued';
  if p_dead_tokens is not null then update public.push_tokens set disabled_at = now() where token = any(p_dead_tokens); end if;
end $$;
revoke all on function public.claim_push, public.push_result from public, anon, authenticated;
grant execute on function public.claim_push, public.push_result to rentife_jobs;
grant select on public.push_queue, public.push_tokens to rentife_jobs;
drop policy if exists svc_read on public.push_queue;
create policy svc_read on public.push_queue for select to rentife_jobs using (true);
drop policy if exists svc_read on public.push_tokens;
create policy svc_read on public.push_tokens for select to rentife_jobs using (true);
