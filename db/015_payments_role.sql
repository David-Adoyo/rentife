-- Webhooks and the matcher connect as rentife_payments (Vercel env DATABASE_PAYMENTS_URL).
-- create role rentife_payments login password '<generated>' noinherit;
-- It reads what matching needs (unit codes, tenancies, tenant names and phones, balances, payer links)
-- and changes money only through the SECURITY DEFINER functions in 014.
grant usage on schema public, app, pgmq to rentife_payments;
grant select on public.organisations, public.properties, public.units, public.unit_codes, public.tenancies, public.tenants,
  public.payment_integrations, public.payments, public.payer_links, public.ledger_entries, public.allocations, public.charges,
  public.unmatched_queue, public.receipts, public.message_outbox to rentife_payments;
grant select on public.tenancy_balances to rentife_payments;
do $$
declare t text;
begin
  foreach t in array array['organisations', 'properties', 'units', 'unit_codes', 'tenancies', 'tenants', 'payment_integrations', 'payments',
                           'payer_links', 'ledger_entries', 'allocations', 'charges', 'unmatched_queue', 'receipts', 'message_outbox'] loop
    execute format('drop policy if exists payments_read on public.%I', t);
    execute format('create policy payments_read on public.%I for select to rentife_payments using (true)', t);
  end loop;
end $$;
grant execute on function public.record_raw_event, public.ingest_payment, public.auto_match_payment, public.queue_payment,
  public.reverse_payment, public.integration_status, app.daraja_credentials to rentife_payments;
grant execute on function app.is_payments_service() to rentife_payments, authenticated;
-- The ingest queue (pgmq): read and delete messages.
grant select, update, delete on all tables in schema pgmq to rentife_payments;
grant execute on all functions in schema pgmq to rentife_payments;

-- The payment detail page shows the raw notification (phone redacted) after RLS confirms the viewer may
-- see that payment; it reads it with this role.
grant select on public.raw_mpesa_events to rentife_payments;
drop policy if exists payments_read on public.raw_mpesa_events;
create policy payments_read on public.raw_mpesa_events for select to rentife_payments using (true);
