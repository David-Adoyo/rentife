-- Stage 13: heartbeats for the status page and uptime monitoring (/status, /api/health).
create table if not exists public.job_heartbeats (
  job text primary key check (job ~ '^[a-z_]{2,40}$'),
  last_ok_at timestamptz not null default now(),
  last_result jsonb not null default '{}'
);
alter table public.job_heartbeats enable row level security;
alter table public.job_heartbeats force row level security;
revoke all on public.job_heartbeats from anon, public, authenticated;
grant select on public.job_heartbeats to rentife_jobs;
drop policy if exists svc_read on public.job_heartbeats;
create policy svc_read on public.job_heartbeats for select to rentife_jobs using (true);

create or replace function public.job_heartbeat(p_job text, p_result jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  insert into public.job_heartbeats (job, last_ok_at, last_result) values (p_job, now(), coalesce(p_result, '{}'))
  on conflict (job) do update set last_ok_at = now(), last_result = excluded.last_result;
end $$;

-- Aggregate health only (no organisation names or amounts): safe for the public status page.
create or replace function public.platform_health() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tick_age_s', (select extract(epoch from now() - last_ok_at)::int from public.job_heartbeats where job = 'tick'),
    'daily_age_s', (select extract(epoch from now() - last_ok_at)::int from public.job_heartbeats where job = 'daily'),
    'payments_waiting', (select count(*)::int from public.payments where match_status = 'pending'),
    'oldest_waiting_s', (select coalesce(extract(epoch from now() - min(received_at))::int, 0) from public.payments where match_status = 'pending'),
    'messages_due', (select count(*)::int from public.message_outbox where status = 'queued' and coalesce(scheduled_for, created_at) < now() - interval '15 minutes'),
    'last_payment_s', (select extract(epoch from now() - max(received_at))::int from public.payments))
$$;
revoke all on function public.job_heartbeat(text, jsonb), public.platform_health() from public, anon, authenticated;
grant execute on function public.job_heartbeat(text, jsonb), public.platform_health() to rentife_jobs;
