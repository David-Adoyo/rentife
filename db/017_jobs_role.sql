-- Scheduled jobs (reminders, sending messages, plan checks; later STK checks, subscriptions, statements)
-- connect as rentife_jobs (Vercel env DATABASE_JOBS_URL).
-- create role rentife_jobs login password '<generated>' noinherit;
grant usage on schema public, app to rentife_jobs;
do $$
declare t text;
begin
  foreach t in array array['organisations', 'properties', 'units', 'tenancies', 'tenants', 'charges', 'allocations', 'ledger_entries',
                           'reminder_rules', 'public_holidays', 'payment_plans', 'plan_instalments', 'message_outbox', 'notices',
                           'receipts', 'payment_settings', 'payments', 'charge_types', 'memberships', 'profiles'] loop
    execute format('grant select on public.%I to rentife_jobs', t);
    execute format('drop policy if exists jobs_read on public.%I', t);
    execute format('create policy jobs_read on public.%I for select to rentife_jobs using (true)', t);
  end loop;
end $$;
grant select on public.tenancy_balances, public.charge_balances to rentife_jobs;
grant execute on function public.queue_messages, public.claim_outbox, public.outbox_result, public.outbox_delivery, public.set_plan_status to rentife_jobs;
grant execute on function app.is_jobs_service() to rentife_jobs, authenticated;

-- Supabase calls Rentife's job endpoint on a schedule (Vercel Hobby only allows daily crons).
-- The shared secret lives in Vault as 'rentife_cron_secret'.
create or replace function app.call_job(p_job text) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_get(
    url := 'https://rentife.co.ke/api/jobs/' || p_job,
    headers := jsonb_build_object('x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'rentife_cron_secret')),
    timeout_milliseconds := 55000)
$$;
revoke all on function app.call_job(text) from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname in ('rentife-tick', 'rentife-daily');
select cron.schedule('rentife-tick', '*/2 * * * *', $$select app.call_job('tick')$$);
select cron.schedule('rentife-daily', '0 6 * * *', $$select app.call_job('daily')$$);  -- 09:00 Nairobi
