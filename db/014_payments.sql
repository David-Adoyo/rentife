-- Stage 6: payments — ingestion, matching queue, allocation, receipts, reversals (masterplan §6.5, §7.2–7.4).
-- Money in cents. Raw events are immutable; a payment's amount and reference never change; corrections
-- are new ledger entries (a reversal is a debit plus negative allocations that reopen the charges).
--
-- Webhooks and the matcher connect as rentife_payments (created outside this file; password only in Vercel
-- as DATABASE_PAYMENTS_URL). It may read what matching needs and act only through the functions below.

-- ── Integrations (Daraja credentials live in Vault; only their ids are stored here) ─────────────────
create table if not exists public.payment_integrations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organisations(id) on delete cascade,
  provider text not null check (provider in ('mpesa_paybill', 'mpesa_till', 'bank_paybill')),
  shortcode text not null check (shortcode ~ '^[0-9]{5,7}$'),
  environment text not null default 'production' check (environment in ('sandbox', 'production')),
  consumer_key_id uuid,
  consumer_secret_id uuid,
  passkey_id uuid,
  hook_hash text,          -- sha256 of the secret path segment registered with Safaricom
  pending_hook_hash text,  -- a new secret being registered; accepted until registration finishes
  hook_hint text,          -- last 4 characters, for display only
  status text not null default 'not_connected' check (status in ('not_connected', 'connected', 'registered', 'error')),
  last_verified_at timestamptz,
  c2b_registered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.raw_mpesa_events (
  id bigint generated always as identity primary key,
  org_id uuid references public.organisations(id) on delete cascade,
  integration_id uuid references public.payment_integrations(id) on delete set null,
  kind text not null check (kind in ('c2b_validation', 'c2b_confirmation', 'stk_callback', 'reversal', 'register_result', 'import')),
  payload jsonb not null,
  headers jsonb not null default '{}',
  source_ip text,
  secret_ok boolean not null,
  received_at timestamptz not null default now()
);
create index if not exists raw_mpesa_events_org on public.raw_mpesa_events (org_id, received_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  integration_id uuid references public.payment_integrations(id) on delete set null,
  provider_ref text not null check (provider_ref ~ '^[A-Za-z0-9-]{4,40}$'),
  amount bigint not null check (amount > 0),
  msisdn_hash text,
  msisdn_last3 text check (msisdn_last3 is null or msisdn_last3 ~ '^[0-9]{3}$'),
  payer_name text not null default '',
  bill_ref text not null default '',
  paid_at timestamptz not null,
  channel text not null check (channel in ('c2b', 'stk', 'ratiba', 'import', 'manual_cash', 'bank')),
  match_status text not null default 'pending'
    check (match_status in ('pending', 'auto_matched', 'suggested', 'unmatched', 'manual', 'split', 'not_ours', 'reversed')),
  match_confidence smallint,
  matched_tenancy_id uuid references public.tenancies(id),
  raw_event_id bigint references public.raw_mpesa_events(id),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  reversed_at timestamptz,
  note text not null default '',
  unique (org_id, provider_ref)
);
create index if not exists payments_feed on public.payments (org_id, paid_at desc);
create index if not exists payments_status on public.payments (org_id, match_status);

create table if not exists public.payer_links (
  org_id uuid not null references public.organisations(id) on delete cascade,
  msisdn_hash text not null,
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  strength int not null default 1,
  last_used_at timestamptz not null default now(),
  primary key (org_id, msisdn_hash, tenancy_id)
);

create table if not exists public.unmatched_queue (
  payment_id uuid primary key references public.payments(id),
  org_id uuid not null references public.organisations(id) on delete cascade,
  suggestions jsonb not null default '[]',
  created_at timestamptz not null default now(),
  assigned_to uuid,
  resolved_at timestamptz,
  resolution text check (resolution in ('assigned', 'split', 'not_ours')),
  resolved_by uuid,
  note text not null default ''
);
create index if not exists unmatched_open on public.unmatched_queue (org_id) where resolved_at is null;

create table if not exists public.receipt_counters (org_id uuid not null, year int not null, last int not null, primary key (org_id, year));
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  payment_id uuid not null references public.payments(id),
  tenancy_id uuid not null references public.tenancies(id),
  number text not null,
  verify_code text not null unique check (verify_code ~ '^[A-Z2-9]{8}$'),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  unique (payment_id, tenancy_id),
  unique (org_id, number)
);

-- Outbound messages. Rendering and sending start in Stage 7 (Africa's Talking); until then they wait here.
create table if not exists public.message_outbox (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  tenancy_id uuid references public.tenancies(id),
  tenant_id uuid references public.tenants(id),
  channel text not null default 'sms' check (channel in ('sms', 'whatsapp', 'email')),
  template text not null,
  vars jsonb not null default '{}',
  receipt_id uuid references public.receipts(id),
  status text not null default 'queued' check (status in ('queued', 'sent', 'delivered', 'failed', 'no_provider', 'no_consent')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_ref text,
  error text
);
create index if not exists outbox_queued on public.message_outbox (status, created_at) where status = 'queued';

-- Negative allocations are allowed only for reversals (they reopen what a payment had paid off).
alter table public.allocations drop constraint if exists allocations_amount_check;
alter table public.allocations add constraint allocations_amount_check check (amount <> 0);

-- ── Immutability ──────────────────────────────────────────────────────────────────────────
drop trigger if exists immutable on public.raw_mpesa_events;
create trigger immutable before update or delete on public.raw_mpesa_events for each row execute function app.forbid_change();

create or replace function app.payments_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Payments cannot be deleted'; end if;
  if (new.org_id, new.provider_ref, new.amount, new.paid_at, new.channel, new.msisdn_hash, new.payer_name, new.bill_ref)
     is distinct from (old.org_id, old.provider_ref, old.amount, old.paid_at, old.channel, old.msisdn_hash, old.payer_name, old.bill_ref) then
    raise exception 'A payment''s details cannot be changed';
  end if;
  return new;
end $$;
drop trigger if exists payments_guard on public.payments;
create trigger payments_guard before update or delete on public.payments for each row execute function app.payments_guard();

create or replace function app.receipts_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Receipts cannot be deleted'; end if;
  if (new.number, new.amount, new.payment_id, new.tenancy_id, new.verify_code) is distinct from (old.number, old.amount, old.payment_id, old.tenancy_id, old.verify_code)
    or (old.voided_at is not null) then raise exception 'Receipts cannot be changed'; end if;
  return new;
end $$;
drop trigger if exists receipts_guard on public.receipts;
create trigger receipts_guard before update or delete on public.receipts for each row execute function app.receipts_guard();

-- ── RLS ───────────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['payment_integrations', 'raw_mpesa_events', 'payments', 'payer_links', 'unmatched_queue', 'receipt_counters', 'receipts', 'message_outbox'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
  end loop;
end $$;
grant select on public.payment_integrations, public.payments, public.unmatched_queue, public.receipts, public.message_outbox, public.payer_links to authenticated;

-- Integration status: owners, managers, accountants. Secrets are in Vault and never readable here.
drop policy if exists pi_select on public.payment_integrations;
create policy pi_select on public.payment_integrations for select to authenticated
  using (app.has_role(org_id, array['owner', 'manager', 'accountant']::public.member_role[]));
-- Payments: matched ones follow the tenancy's money rules; unmatched ones are seen by owner/manager/accountant.
drop policy if exists pay_select on public.payments;
create policy pay_select on public.payments for select to authenticated using (
  app.has_role(org_id, array['owner', 'manager', 'accountant']::public.member_role[])
  or (matched_tenancy_id is not null and app.can_see_tenancy_money(matched_tenancy_id)));
drop policy if exists uq_select on public.unmatched_queue;
create policy uq_select on public.unmatched_queue for select to authenticated
  using (app.has_role(org_id, array['owner', 'manager', 'accountant']::public.member_role[]));
drop policy if exists rc_select on public.receipts;
create policy rc_select on public.receipts for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
drop policy if exists mo_select on public.message_outbox;
create policy mo_select on public.message_outbox for select to authenticated
  using (app.has_role(org_id, array['owner', 'manager']::public.member_role[]));
drop policy if exists pl_select on public.payer_links;
create policy pl_select on public.payer_links for select to authenticated
  using (app.has_role(org_id, array['owner', 'manager']::public.member_role[]));
-- raw_mpesa_events, receipt_counters: no policies → no access for signed-in users (service only).

-- ── Allocation: skip reversed payments' credit ──────────────────────────────────────────────
create or replace function app.apply_credits(p_tenancy uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare cr record; ch record; v_left bigint; v_take bigint; v_applied bigint := 0;
begin
  perform 1 from public.tenancies where id = p_tenancy for update;
  for cr in
    select l.id, l.org_id, l.credit - coalesce((select sum(a.amount) from public.allocations a where a.ledger_entry_id = l.id), 0) as unallocated
    from public.ledger_entries l
    where l.tenancy_id = p_tenancy and l.credit > 0 and l.kind in ('payment', 'credit_note')
      and not exists (select 1 from public.ledger_entries r where r.kind = 'reversal' and r.payment_id = l.payment_id and r.tenancy_id = l.tenancy_id and l.payment_id is not null)
    order by l.effective_date, l.id
  loop
    v_left := cr.unallocated;
    continue when v_left <= 0;
    for ch in
      select cb.id, cb.outstanding from public.charge_balances cb
      join public.charge_types ct on ct.org_id = cb.org_id and ct.code = cb.charge_type
      where cb.tenancy_id = p_tenancy and cb.outstanding > 0
      order by cb.due_date, ct.priority, cb.created_at
    loop
      exit when v_left <= 0;
      v_take := least(v_left, ch.outstanding);
      insert into public.allocations (org_id, ledger_entry_id, charge_id, amount) values (cr.org_id, cr.id, ch.id, v_take);
      perform app.refresh_charge_status(ch.id);
      v_left := v_left - v_take; v_applied := v_applied + v_take;
    end loop;
  end loop;
  return v_applied;
end $$;

-- ── Helpers ───────────────────────────────────────────────────────────────────────────────
-- The payments service: the rentife_payments login, or the database owner acting as itself (migrations,
-- rolled-back tests). A signed-in user never qualifies: their session runs as role authenticated.
create or replace function app.is_payments_service() returns boolean language sql stable as $$
  select session_user = 'rentife_payments' or (session_user = 'postgres' and coalesce(current_setting('role', true), 'none') = 'none') $$;

create or replace function app.next_receipt_number(p_org uuid, p_year int) returns text
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into public.receipt_counters (org_id, year, last) values (p_org, p_year, 1)
  on conflict (org_id, year) do update set last = public.receipt_counters.last + 1 returning last into v;
  return format('RCT-%s-%s', p_year, lpad(v::text, 6, '0'));
end $$;

create or replace function app.verify_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1), '')
  from (select extensions.gen_random_bytes(8) b) x, generate_series(0, 7) i $$;

-- ── Ingestion ─────────────────────────────────────────────────────────────────────────────
create or replace function public.record_raw_event(p_org uuid, p_integration uuid, p_kind text, p_payload jsonb, p_headers jsonb, p_ip text, p_secret_ok boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  insert into public.raw_mpesa_events (org_id, integration_id, kind, payload, headers, source_ip, secret_ok)
  values (p_org, p_integration, p_kind, p_payload, coalesce(p_headers, '{}'), p_ip, p_secret_ok) returning id into v;
  return v;
end $$;

-- Returns the new payment id, or null for a duplicate (same M-Pesa reference already received).
create or replace function public.ingest_payment(p_org uuid, p_integration uuid, p_raw bigint, p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; v_channel text := p ->> 'channel';
begin
  if app.is_payments_service() then null;
  elsif v_channel in ('import', 'manual_cash', 'bank') and app.has_role(p_org, array['owner', 'manager']::public.member_role[]) then null;
  else raise exception 'Not allowed'; end if;
  insert into public.payments (org_id, integration_id, provider_ref, amount, msisdn_hash, msisdn_last3, payer_name, bill_ref, paid_at, channel, raw_event_id)
  values (p_org, p_integration, upper(trim(p ->> 'provider_ref')), (p ->> 'amount')::bigint, nullif(p ->> 'msisdn_hash', ''), nullif(p ->> 'msisdn_last3', ''),
          left(coalesce(p ->> 'payer_name', ''), 120), left(coalesce(p ->> 'bill_ref', ''), 60), (p ->> 'paid_at')::timestamptz, v_channel, p_raw)
  on conflict (org_id, provider_ref) do nothing
  returning id into v;
  if v is not null then perform pgmq.send('payments_ingest', jsonb_build_object('payment_id', v)); end if;
  return v;
end $$;

-- ── Applying a payment to one or more tenancies (the money movement) ──────────────────────────
-- p_splits: [{tenancy_id, amount}] summing to the payment amount. Creates ledger credits, allocates
-- oldest-first, issues a receipt per tenancy and queues the receipt SMS. One transaction.
create or replace function app.apply_payment(p_payment uuid, p_splits jsonb, p_status text, p_confidence int, p_by uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pay public.payments; s jsonb; v_t record; v_entry bigint; v_total bigint := 0; v_amt bigint; v_rcpt uuid; v_no text; v_code text;
  v_bal bigint; v_out jsonb := '[]'; v_tenant uuid; v_unit text;
begin
  select * into pay from public.payments where id = p_payment for update;
  if pay.id is null then raise exception 'Payment not found'; end if;
  if pay.match_status not in ('pending', 'suggested', 'unmatched') then raise exception 'This payment has already been dealt with'; end if;
  for s in select * from jsonb_array_elements(p_splits) loop v_total := v_total + (s ->> 'amount')::bigint; end loop;
  if v_total <> pay.amount then raise exception 'The parts must add up to the payment (KSh %)', pay.amount / 100; end if;
  for s in select * from jsonb_array_elements(p_splits) loop
    v_amt := (s ->> 'amount')::bigint;
    if v_amt <= 0 then raise exception 'Each part must be more than zero'; end if;
    select t.id, t.org_id, t.tenant_id, u.unit_code into v_t from public.tenancies t join public.units u on u.id = t.unit_id where t.id = (s ->> 'tenancy_id')::uuid;
    if v_t.id is null or v_t.org_id <> pay.org_id then raise exception 'Tenancy not in this organisation'; end if;
    insert into public.ledger_entries (org_id, tenancy_id, kind, credit, payment_id, description, effective_date, created_by)
    values (pay.org_id, v_t.id, 'payment', v_amt, pay.id,
            case pay.channel when 'c2b' then 'M-Pesa ' when 'stk' then 'M-Pesa ' when 'import' then 'M-Pesa (statement) ' when 'bank' then 'Bank ' else 'Cash ' end || pay.provider_ref,
            (pay.paid_at at time zone 'Africa/Nairobi')::date, p_by)
    returning id into v_entry;
    perform app.apply_credits(v_t.id);
    v_no := app.next_receipt_number(pay.org_id, extract(year from (pay.paid_at at time zone 'Africa/Nairobi'))::int);
    loop
      v_code := app.verify_code();
      exit when not exists (select 1 from public.receipts where verify_code = v_code);
    end loop;
    insert into public.receipts (org_id, payment_id, tenancy_id, number, verify_code, amount)
    values (pay.org_id, pay.id, v_t.id, v_no, v_code, v_amt) returning id into v_rcpt;
    select balance into v_bal from public.tenancy_balances where tenancy_id = v_t.id;
    insert into public.message_outbox (org_id, tenancy_id, tenant_id, template, vars, receipt_id)
    values (pay.org_id, v_t.id, v_t.tenant_id, case when v_bal < 0 then 'overpayment' else 'receipt' end,
            jsonb_build_object('amount', v_amt, 'unit', v_t.unit_code, 'receipt_no', v_no, 'balance', greatest(v_bal, 0), 'credit', greatest(-v_bal, 0), 'verify_code', v_code),
            v_rcpt);
    v_out := v_out || jsonb_build_object('tenancy_id', v_t.id, 'receipt', v_no, 'balance', v_bal);
  end loop;
  update public.payments set match_status = p_status, match_confidence = p_confidence, processed_at = now(),
         matched_tenancy_id = case when jsonb_array_length(p_splits) = 1 then (p_splits -> 0 ->> 'tenancy_id')::uuid end
  where id = pay.id;
  return v_out;
end $$;

-- Matcher (service): auto-match.
create or replace function public.auto_match_payment(p_payment uuid, p_tenancy uuid, p_confidence int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_amt bigint;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  select amount into v_amt from public.payments where id = p_payment;
  return app.apply_payment(p_payment, jsonb_build_array(jsonb_build_object('tenancy_id', p_tenancy, 'amount', v_amt)), 'auto_matched', p_confidence, null);
end $$;

-- Matcher (service): needs a person. Suggestions: [{tenancy_id, unit_code, score, reasons[]}].
create or replace function public.queue_payment(p_payment uuid, p_suggestions jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare pay public.payments;
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if pay.match_status <> 'pending' then return; end if;
  insert into public.unmatched_queue (payment_id, org_id, suggestions) values (pay.id, pay.org_id, coalesce(p_suggestions, '[]'))
  on conflict (payment_id) do update set suggestions = excluded.suggestions;
  update public.payments set match_status = case when jsonb_array_length(coalesce(p_suggestions, '[]')) > 0 then 'suggested' else 'unmatched' end,
         match_confidence = coalesce((p_suggestions -> 0 ->> 'score')::int, 0), processed_at = now()
  where id = pay.id;
end $$;

-- A person assigns a payment (one tenancy or split). Learns the phone for next time.
create or replace function public.assign_payment(p_payment uuid, p_splits jsonb, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay public.payments; s jsonb; v_out jsonb; v_prop uuid;
begin
  select * into pay from public.payments where id = p_payment;
  if pay.id is null then raise exception 'Payment not found'; end if;
  for s in select * from jsonb_array_elements(p_splits) loop
    select u.property_id into v_prop from public.tenancies t join public.units u on u.id = t.unit_id where t.id = (s ->> 'tenancy_id')::uuid and t.org_id = pay.org_id;
    if v_prop is null or not app.can_edit_property(pay.org_id, v_prop) then raise exception 'Not allowed'; end if;
  end loop;
  v_out := app.apply_payment(p_payment, p_splits, case when jsonb_array_length(p_splits) > 1 then 'split' else 'manual' end, 100, auth.uid());
  if pay.msisdn_hash is not null then
    for s in select * from jsonb_array_elements(p_splits) loop
      insert into public.payer_links (org_id, msisdn_hash, tenancy_id) values (pay.org_id, pay.msisdn_hash, (s ->> 'tenancy_id')::uuid)
      on conflict (org_id, msisdn_hash, tenancy_id) do update set strength = public.payer_links.strength + 1, last_used_at = now();
    end loop;
  end if;
  update public.unmatched_queue set resolved_at = now(), resolved_by = auth.uid(), note = coalesce(p_note, ''),
         resolution = case when jsonb_array_length(p_splits) > 1 then 'split' else 'assigned' end
  where payment_id = p_payment;
  return v_out;
end $$;

create or replace function public.mark_not_ours(p_payment uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare pay public.payments;
begin
  select * into pay from public.payments where id = p_payment for update;
  if pay.id is null or not app.has_role(pay.org_id, array['owner', 'manager']::public.member_role[]) then raise exception 'Not allowed'; end if;
  if pay.match_status not in ('pending', 'suggested', 'unmatched') then raise exception 'This payment has already been dealt with'; end if;
  if char_length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Add a note, for example who will refund it'; end if;
  update public.payments set match_status = 'not_ours', processed_at = now(), note = trim(p_note) where id = pay.id;
  update public.unmatched_queue set resolved_at = now(), resolved_by = auth.uid(), resolution = 'not_ours', note = trim(p_note) where payment_id = pay.id;
end $$;

-- Reversal: a new debit per tenancy the payment went to, negative allocations reopening exactly what
-- it paid off, receipts voided. Owner (or the payments service for an M-Pesa reversal notice).
create or replace function public.reverse_payment(p_payment uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare pay public.payments; e record; a record; v_rev bigint;
begin
  select * into pay from public.payments where id = p_payment for update;
  if pay.id is null then raise exception 'Payment not found'; end if;
  if not (app.is_payments_service() or app.has_role(pay.org_id, array['owner']::public.member_role[])) then raise exception 'Only the owner can reverse a payment'; end if;
  if pay.match_status = 'reversed' then return; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Give a reason for the reversal'; end if;
  for e in select * from public.ledger_entries where payment_id = pay.id and kind = 'payment' loop
    perform 1 from public.tenancies where id = e.tenancy_id for update;
    insert into public.ledger_entries (org_id, tenancy_id, kind, debit, payment_id, description, effective_date, created_by)
    values (e.org_id, e.tenancy_id, 'reversal', e.credit, pay.id, 'Reversed ' || pay.provider_ref || ': ' || trim(p_reason),
            (now() at time zone 'Africa/Nairobi')::date, auth.uid())
    returning id into v_rev;
    for a in select charge_id, sum(amount) amt from public.allocations where ledger_entry_id = e.id group by charge_id having sum(amount) > 0 loop
      insert into public.allocations (org_id, ledger_entry_id, charge_id, amount) values (e.org_id, v_rev, a.charge_id, -a.amt);
      perform app.refresh_charge_status(a.charge_id);
    end loop;
    perform app.apply_credits(e.tenancy_id);
  end loop;
  update public.receipts set voided_at = now() where payment_id = pay.id and voided_at is null;
  update public.payments set match_status = 'reversed', reversed_at = now(), note = trim(p_reason) where id = pay.id;
  update public.unmatched_queue set resolved_at = coalesce(resolved_at, now()), resolution = coalesce(resolution, 'not_ours'), note = trim(p_reason)
  where payment_id = pay.id;
end $$;

-- Charge status: an all-waiver charge is "waived"; reversal entries count like payments for this purpose.
create or replace function app.refresh_charge_status(p_charge uuid) returns void
language sql security definer set search_path = '' as $$
  update public.charges c set status = case
      when cb.outstanding <= 0 and not exists (
             select 1 from public.allocations al join public.ledger_entries le on le.id = al.ledger_entry_id
             where al.charge_id = c.id and al.amount > 0 and le.kind not in ('waiver', 'write_off'))
        then 'waived'
      when cb.outstanding <= 0 then 'paid'
      when cb.allocated > 0 then 'part_paid'
      else 'open' end
  from public.charge_balances cb where cb.id = c.id and c.id = p_charge
$$;

-- ── Public receipt check (/r/<code>): only number, amount, date, property and whether it's valid ──
create or replace function public.verify_receipt(p_code text)
returns table (number text, amount bigint, paid_on date, property text, valid boolean)
language sql stable security definer set search_path = '' as $$
  select r.number, r.amount, (p.paid_at at time zone 'Africa/Nairobi')::date, pr.name, r.voided_at is null
  from public.receipts r join public.payments p on p.id = r.payment_id
  join public.tenancies t on t.id = r.tenancy_id join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
  where r.verify_code = upper(trim(p_code))
$$;

-- ── Daraja credentials (Vault) ──────────────────────────────────────────────────────────────
-- Owner saves credentials. Values go into Vault; only their ids are kept. Empty values keep the old ones.
create or replace function public.save_daraja(p_org uuid, p_provider text, p_shortcode text, p_environment text,
                                              p_key text, p_secret text, p_passkey text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.payment_integrations;
begin
  if not app.has_role(p_org, array['owner']::public.member_role[]) then raise exception 'Only the owner can connect M-Pesa'; end if;
  if p_environment not in ('sandbox', 'production') then raise exception 'Choose sandbox or live'; end if;
  select * into v from public.payment_integrations where org_id = p_org;
  if v.id is null then
    if coalesce(p_key, '') = '' or coalesce(p_secret, '') = '' then raise exception 'Enter the consumer key and consumer secret'; end if;
    insert into public.payment_integrations (org_id, provider, shortcode, environment) values (p_org, p_provider, p_shortcode, p_environment) returning * into v;
  end if;
  if coalesce(p_key, '') <> '' then
    if v.consumer_key_id is null then v.consumer_key_id := vault.create_secret(p_key, 'daraja_key_' || v.id, 'Daraja consumer key');
    else perform vault.update_secret(v.consumer_key_id, p_key); end if;
  end if;
  if coalesce(p_secret, '') <> '' then
    if v.consumer_secret_id is null then v.consumer_secret_id := vault.create_secret(p_secret, 'daraja_secret_' || v.id, 'Daraja consumer secret');
    else perform vault.update_secret(v.consumer_secret_id, p_secret); end if;
  end if;
  if coalesce(p_passkey, '') <> '' then
    if v.passkey_id is null then v.passkey_id := vault.create_secret(p_passkey, 'daraja_passkey_' || v.id, 'Daraja passkey');
    else perform vault.update_secret(v.passkey_id, p_passkey); end if;
  end if;
  update public.payment_integrations set provider = p_provider, shortcode = p_shortcode, environment = p_environment,
    consumer_key_id = v.consumer_key_id, consumer_secret_id = v.consumer_secret_id, passkey_id = v.passkey_id,
    status = 'not_connected', last_error = null, updated_at = now()
  where id = v.id;
  insert into public.audit_log (org_id, actor, action, entity, entity_id, after)
  values (p_org, auth.uid(), 'payment_credentials_changed', 'payment_integrations', v.id, jsonb_build_object('shortcode', p_shortcode, 'environment', p_environment));
end $$;

-- Service only: decrypted credentials for one integration.
create or replace function app.daraja_credentials(p_integration uuid)
returns table (org_id uuid, provider text, shortcode text, environment text, consumer_key text, consumer_secret text, passkey text)
language sql stable security definer set search_path = '' as $$
  select i.org_id, i.provider, i.shortcode, i.environment,
         (select decrypted_secret from vault.decrypted_secrets where id = i.consumer_key_id),
         (select decrypted_secret from vault.decrypted_secrets where id = i.consumer_secret_id),
         (select decrypted_secret from vault.decrypted_secrets where id = i.passkey_id)
  from public.payment_integrations i where i.id = p_integration and app.is_payments_service()
$$;

-- Service only: record a connection test or registration result.
create or replace function public.integration_status(p_integration uuid, p_status text, p_error text, p_pending_hash text, p_hint text, p_promote boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_payments_service() then raise exception 'Not allowed'; end if;
  update public.payment_integrations set
    status = coalesce(p_status, status), last_error = p_error,
    last_verified_at = case when p_status in ('connected', 'registered') then now() else last_verified_at end,
    pending_hook_hash = case when p_promote then null when p_pending_hash is not null then p_pending_hash else pending_hook_hash end,
    hook_hash = case when p_promote then pending_hook_hash else hook_hash end,
    hook_hint = case when p_promote then coalesce(p_hint, hook_hint) else hook_hint end,
    c2b_registered_at = case when p_promote then now() else c2b_registered_at end,
    updated_at = now()
  where id = p_integration;
end $$;

revoke all on function public.record_raw_event, public.ingest_payment, public.auto_match_payment, public.queue_payment,
  public.assign_payment, public.mark_not_ours, public.reverse_payment, public.save_daraja, public.integration_status,
  app.daraja_credentials, app.apply_payment from public, anon;
grant execute on function public.ingest_payment, public.assign_payment, public.mark_not_ours, public.reverse_payment, public.save_daraja to authenticated;
grant execute on function public.verify_receipt(text) to anon, authenticated;
