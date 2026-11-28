-- Stage 9: operations — utilities, maintenance, inspections, deposits, vacate and listings (masterplan §7.8–7.10, §7.13, §7.15).

-- ── Utilities ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.tariffs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  property_id uuid not null,
  meter_type text not null check (meter_type in ('water', 'electricity')),
  rate_per_unit bigint not null check (rate_per_unit >= 0),   -- cents per unit (m³ or kWh)
  fixed_fee bigint not null default 0 check (fixed_fee >= 0), -- cents per month
  spike_pct int not null default 50 check (spike_pct between 10 and 1000),
  effective_from date not null default (now() at time zone 'Africa/Nairobi')::date,
  created_at timestamptz not null default now(),
  unique (property_id, meter_type, effective_from),
  foreign key (property_id, org_id) references public.properties(id, org_id) on delete cascade
);
create table if not exists public.meter_rounds (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  property_id uuid not null,
  meter_type text not null check (meter_type in ('water', 'electricity')),
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  started_by uuid default auth.uid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (property_id, meter_type, period),
  foreign key (property_id, org_id) references public.properties(id, org_id) on delete cascade
);
create table if not exists public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  round_id uuid references public.meter_rounds(id) on delete cascade,
  unit_id uuid not null,
  meter_type text not null check (meter_type in ('water', 'electricity')),
  period text not null,
  reading numeric(12, 2) not null check (reading >= 0),
  previous numeric(12, 2),
  consumption numeric(12, 2),
  photo_path text,
  extracted_value numeric(12, 2),
  extraction_confidence numeric(4, 3),
  status text not null default 'draft' check (status in ('draft', 'flagged', 'confirmed', 'rejected')),
  flag_reason text,
  entered_by uuid default auth.uid(),
  confirmed_by uuid,
  confirmed_at timestamptz,
  tariff jsonb,
  charge_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, meter_type, period),
  foreign key (unit_id, org_id) references public.units(id, org_id) on delete cascade
);

-- ── Maintenance ───────────────────────────────────────────────────────────────────────────
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text, trade text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.ticket_events (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  kind text not null check (kind in ('created', 'status', 'assigned', 'note', 'cost', 'photo', 'tenant_confirmed', 'tenant_reopened')),
  from_status text, to_status text, note text not null default '',
  by_user uuid default auth.uid(), by_tenant boolean not null default false,
  at timestamptz not null default now()
);
alter table public.tickets add constraint tickets_vendor_fk foreign key (vendor_id) references public.vendors(id) on delete set null not valid;

-- ── Inspections and deposits ──────────────────────────────────────────────────────────────
create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  kind text not null check (kind in ('move_in', 'move_out', 'routine')),
  template text not null default '1br',
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed')),
  scheduled_for date,
  items jsonb not null default '[]',      -- [{key, room, item, condition: good|fair|poor|missing, note, photos[]}]
  completed_at timestamptz, completed_by uuid,
  tenant_ack_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create table if not exists public.deposit_entries (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  tenancy_id uuid not null references public.tenancies(id) on delete cascade,
  kind text not null check (kind in ('held', 'deduction', 'refunded')),
  amount bigint not null check (amount > 0),
  reason text not null default '',
  inspection_id uuid references public.inspections(id),
  item_key text,
  reference text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
drop trigger if exists immutable on public.deposit_entries;
create trigger immutable before update or delete on public.deposit_entries for each row execute function app.forbid_change();
create or replace view public.deposit_balances with (security_invoker = true) as
  select t.id tenancy_id, t.org_id,
    coalesce(sum(d.amount) filter (where d.kind = 'held'), 0)::bigint held,
    coalesce(sum(d.amount) filter (where d.kind = 'deduction'), 0)::bigint deducted,
    coalesce(sum(d.amount) filter (where d.kind = 'refunded'), 0)::bigint refunded,
    (coalesce(sum(d.amount) filter (where d.kind = 'held'), 0) - coalesce(sum(d.amount) filter (where d.kind in ('deduction', 'refunded')), 0))::bigint refund_due
  from public.tenancies t left join public.deposit_entries d on d.tenancy_id = t.id group by t.id, t.org_id;

-- ── Listings (§7.15) ──────────────────────────────────────────────────────────────────────
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  unit_id uuid not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{4,80}$'),
  title text not null check (char_length(title) between 4 and 100),
  description text not null default '' check (char_length(description) <= 1500),
  rent bigint not null check (rent > 0),
  amenities text[] not null default '{}',
  contact_phone text,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (unit_id, org_id) references public.units(id, org_id) on delete cascade
);

-- ── RLS ───────────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['tariffs', 'meter_rounds', 'meter_readings', 'vendors', 'ticket_events', 'inspections', 'deposit_entries', 'listings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant select on public.deposit_balances to authenticated;
drop policy if exists tf_select on public.tariffs;
create policy tf_select on public.tariffs for select to authenticated using (app.can_see_property(org_id, property_id) and app.has_role(org_id, array['owner', 'manager', 'accountant']::public.member_role[]));
grant insert on public.tariffs to authenticated;
drop policy if exists tf_insert on public.tariffs;
create policy tf_insert on public.tariffs for insert to authenticated with check (app.can_edit_property(org_id, property_id));
drop policy if exists mr_select on public.meter_rounds;
create policy mr_select on public.meter_rounds for select to authenticated using (app.can_see_property(org_id, property_id));
drop policy if exists rd_select on public.meter_readings;
create policy rd_select on public.meter_readings for select to authenticated
  using (exists (select 1 from public.units u where u.id = unit_id and app.can_see_property(u.org_id, u.property_id)));
drop policy if exists vd_select on public.vendors;
create policy vd_select on public.vendors for select to authenticated using (app.is_member(org_id));
grant insert on public.vendors to authenticated;
drop policy if exists vd_insert on public.vendors;
create policy vd_insert on public.vendors for insert to authenticated with check (app.has_role(org_id, array['owner', 'manager']::public.member_role[]));
drop policy if exists te_select on public.ticket_events;
create policy te_select on public.ticket_events for select to authenticated
  using (exists (select 1 from public.tickets k where k.id = ticket_id and app.can_see_property(k.org_id, k.property_id)));
drop policy if exists in_select on public.inspections;
create policy in_select on public.inspections for select to authenticated
  using (exists (select 1 from public.tenancies t join public.units u on u.id = t.unit_id where t.id = tenancy_id and app.can_see_property(t.org_id, u.property_id)));
drop policy if exists de_select on public.deposit_entries;
create policy de_select on public.deposit_entries for select to authenticated using (app.can_see_tenancy_money(tenancy_id));
drop policy if exists ls_select on public.listings;
create policy ls_select on public.listings for select to authenticated
  using (exists (select 1 from public.units u where u.id = unit_id and app.can_see_property(u.org_id, u.property_id)));
grant insert, update on public.listings to authenticated;
drop policy if exists ls_write on public.listings;
create policy ls_write on public.listings for insert to authenticated with check (exists (select 1 from public.units u where u.id = unit_id and app.can_edit_property(u.org_id, u.property_id)));
drop policy if exists ls_update on public.listings;
create policy ls_update on public.listings for update to authenticated using (exists (select 1 from public.units u where u.id = unit_id and app.can_edit_property(u.org_id, u.property_id)));

-- ── Utilities functions ───────────────────────────────────────────────────────────────────
-- Caretaker, manager or owner saves a reading (from a meter round). Previous = last reading for that meter.
-- Flags: lower than last time, or more than spike_pct % above the 3-month average consumption.
create or replace function public.save_reading(p_unit uuid, p_type text, p_period text, p_reading numeric, p_photo text, p_extracted numeric, p_confidence numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u record; v_prev numeric; v_avg numeric; v_cons numeric; v_flag text; v_round uuid; v_spike int; v_id uuid;
begin
  select un.id, un.org_id, un.property_id into u from public.units un where un.id = p_unit;
  if u.id is null or not app.can_see_property(u.org_id, u.property_id)
     or not app.has_role(u.org_id, array['owner', 'manager', 'caretaker']::public.member_role[]) then raise exception 'Not allowed'; end if;
  if p_reading is null or p_reading < 0 then raise exception 'Enter the reading'; end if;
  if exists (select 1 from public.meter_readings where unit_id = p_unit and meter_type = p_type and period = p_period and status = 'confirmed') then
    raise exception 'This month''s reading is already confirmed and billed';
  end if;
  insert into public.meter_rounds (org_id, property_id, meter_type, period) values (u.org_id, u.property_id, p_type, p_period)
  on conflict (property_id, meter_type, period) do update set started_at = public.meter_rounds.started_at returning id into v_round;
  select reading into v_prev from public.meter_readings where unit_id = p_unit and meter_type = p_type and period < p_period and status in ('confirmed', 'draft', 'flagged') order by period desc limit 1;
  select avg(consumption) into v_avg from (select consumption from public.meter_readings where unit_id = p_unit and meter_type = p_type and period < p_period and status = 'confirmed' and consumption is not null order by period desc limit 3) x;
  select spike_pct into v_spike from public.tariffs where property_id = u.property_id and meter_type = p_type order by effective_from desc limit 1;
  v_cons := case when v_prev is null then null else p_reading - v_prev end;
  v_flag := case
    when v_cons is not null and v_cons < 0 then 'Lower than last month''s reading (' || v_prev || ')'
    when v_cons is not null and v_avg is not null and v_avg > 0 and v_cons > v_avg * (1 + coalesce(v_spike, 50) / 100.0)
      then 'Consumption ' || v_cons || ' is more than ' || coalesce(v_spike, 50) || '% above the 3-month average (' || round(v_avg, 1) || ')'
    when v_prev is null then 'First reading for this meter: no previous reading to compare'
    else null end;
  insert into public.meter_readings (org_id, round_id, unit_id, meter_type, period, reading, previous, consumption, photo_path, extracted_value, extraction_confidence, status, flag_reason)
  values (u.org_id, v_round, p_unit, p_type, p_period, p_reading, v_prev, v_cons, p_photo, p_extracted, p_confidence, case when v_flag is null then 'draft' else 'flagged' end, v_flag)
  on conflict (unit_id, meter_type, period) do update set reading = excluded.reading, previous = excluded.previous, consumption = excluded.consumption,
    photo_path = coalesce(excluded.photo_path, public.meter_readings.photo_path), extracted_value = excluded.extracted_value,
    extraction_confidence = excluded.extraction_confidence, status = excluded.status, flag_reason = excluded.flag_reason, entered_by = auth.uid(), updated_at = now()
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'previous', v_prev, 'consumption', v_cons, 'flag', v_flag);
end $$;

-- Manager confirms a reading → a charge (consumption × rate + fixed fee) on the current tenancy, or split.
-- p_split: null (whole charge to the unit's tenancy) or [{tenancy_id, pct}] summing to 100 (shared meter).
-- A first reading (no previous) is saved as the baseline and not billed.
create or replace function public.confirm_reading(p_reading uuid, p_split jsonb default null, p_consumption_override numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.meter_readings; u record; tf public.tariffs; v_cons numeric; v_total bigint; v_charges jsonb := '[]'; s jsonb; v_res jsonb; v_ids uuid[]; v_ten uuid; v_amt bigint; v_left bigint;
begin
  select * into r from public.meter_readings where id = p_reading for update;
  if r.id is null then raise exception 'Reading not found'; end if;
  select un.org_id, un.property_id, un.unit_code into u from public.units un where un.id = r.unit_id;
  if not app.can_edit_property(u.org_id, u.property_id) then raise exception 'Not allowed'; end if;
  if r.status = 'confirmed' then raise exception 'Already confirmed'; end if;
  v_cons := coalesce(p_consumption_override, r.consumption);
  if r.previous is null and p_consumption_override is null then
    update public.meter_readings set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now(), flag_reason = 'Baseline reading (not billed)' where id = r.id;
    return jsonb_build_object('billed', 0, 'baseline', true);
  end if;
  if v_cons is null or v_cons < 0 then raise exception 'Consumption can''t be negative: correct the reading first'; end if;
  select * into tf from public.tariffs where property_id = u.property_id and meter_type = r.meter_type and effective_from <= (now() at time zone 'Africa/Nairobi')::date order by effective_from desc limit 1;
  if tf.id is null then raise exception 'Set a % tariff for this property first', r.meter_type; end if;
  v_total := round(v_cons * tf.rate_per_unit)::bigint + tf.fixed_fee;
  if v_total <= 0 then
    update public.meter_readings set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now(), tariff = to_jsonb(tf) where id = r.id;
    return jsonb_build_object('billed', 0);
  end if;
  if p_split is null then
    select id into v_ten from public.tenancies where unit_id = r.unit_id and status in ('active', 'notice') order by start_date desc limit 1;
    if v_ten is null then raise exception 'No current tenant in % to bill', u.unit_code; end if;
    p_split := jsonb_build_array(jsonb_build_object('tenancy_id', v_ten, 'pct', 100));
  end if;
  if (select sum((x ->> 'pct')::numeric) from jsonb_array_elements(p_split) x) <> 100 then raise exception 'Split percentages must add up to 100'; end if;
  v_left := v_total;
  for s in select value from jsonb_array_elements(p_split) with ordinality t(value, n) order by n loop
    v_amt := case when s = p_split -> (jsonb_array_length(p_split) - 1) then v_left else round(v_total * (s ->> 'pct')::numeric / 100)::bigint end;
    v_left := v_left - v_amt;
    if v_amt > 0 then
      v_charges := v_charges || jsonb_build_object('tenancy_id', s ->> 'tenancy_id', 'charge_type', r.meter_type, 'period', r.period, 'amount', v_amt,
        'due_date', (select coalesce(min(due_date), (now() at time zone 'Africa/Nairobi')::date) from public.charges where tenancy_id = (s ->> 'tenancy_id')::uuid and period = to_char((r.period || '-01')::date + interval '1 month', 'YYYY-MM') and charge_type = 'rent'),
        'description', initcap(r.meter_type) || ' ' || to_char((r.period || '-01')::date, 'Mon YYYY') || ': ' || trim_scale(v_cons) || ' units (' || trim_scale(r.previous) || ' → ' || trim_scale(r.reading) || ') × KSh ' || trim_scale(tf.rate_per_unit / 100.0)
                       || case when tf.fixed_fee > 0 then ' + KSh ' || (tf.fixed_fee / 100) || ' fixed' else '' end
                       || case when jsonb_array_length(p_split) > 1 then ' (' || (s ->> 'pct') || '% share)' else '' end,
        'source', 'meter');
    end if;
  end loop;
  v_res := public.post_charges(u.org_id, (now() at time zone 'Africa/Nairobi')::date, 'manual', v_charges);
  select array_agg(c.id) into v_ids from public.charges c where c.source = 'meter' and c.period = r.period and c.charge_type = r.meter_type
    and c.tenancy_id in (select (x ->> 'tenancy_id')::uuid from jsonb_array_elements(p_split) x) and c.created_at >= now() - interval '1 minute';
  update public.charges set evidence_path = r.photo_path where id = any(v_ids) and r.photo_path is not null;
  update public.meter_readings set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = now(), tariff = to_jsonb(tf), charge_ids = coalesce(v_ids, '{}'),
    consumption = v_cons where id = r.id;
  -- Tell each tenant, with a link to the photo in their portal (§7.8: the photo ends disputes).
  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, dedupe_key)
  select u.org_id, c.tenancy_id, t.tenant_id, 'other', 'meter_bill',
         jsonb_build_object('meter', r.meter_type, 'reading', trim_scale(r.reading)::text, 'consumption', trim_scale(v_cons)::text, 'amount', to_char(c.amount / 100.0, 'FM999,999,990'),
                            'period', to_char((r.period || '-01')::date + interval '1 month', 'Mon YYYY')), 'meter:' || c.id
  from public.charges c join public.tenancies t on t.id = c.tenancy_id where c.id = any(v_ids);
  return jsonb_build_object('billed', v_total, 'charges', coalesce(array_length(v_ids, 1), 0));
end $$;

create or replace function public.reject_reading(p_reading uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select m.id, m.status, un.org_id, un.property_id into r from public.meter_readings m join public.units un on un.id = m.unit_id where m.id = p_reading;
  if r.id is null or not app.can_edit_property(r.org_id, r.property_id) then raise exception 'Not allowed'; end if;
  if r.status = 'confirmed' then raise exception 'Already billed'; end if;
  update public.meter_readings set status = 'rejected', flag_reason = 'Rejected: ' || trim(p_reason), updated_at = now() where id = p_reading;
end $$;

-- ── Maintenance functions ─────────────────────────────────────────────────────────────────
-- Status changes, assignment, cost and notes; tenants are told about status changes by SMS.
-- Closing a ticket needs an "after" photo (§7.9). Cost is recorded by owners/managers only.
create or replace function public.update_ticket(p_ticket uuid, p_status text, p_assigned uuid, p_vendor uuid, p_cost bigint, p_note text, p_after_photo text)
returns void language plpgsql security definer set search_path = '' as $$
declare k public.tickets; v_mgr boolean;
begin
  select * into k from public.tickets where id = p_ticket for update;
  if k.id is null or not app.can_see_property(k.org_id, k.property_id)
     or not app.has_role(k.org_id, array['owner', 'manager', 'caretaker']::public.member_role[]) then raise exception 'Not allowed'; end if;
  v_mgr := app.can_edit_property(k.org_id, k.property_id);
  if p_after_photo is not null then
    update public.tickets set after_photo_paths = after_photo_paths || p_after_photo where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, note) values (k.org_id, k.id, 'photo', 'After photo added');
    k.after_photo_paths := k.after_photo_paths || p_after_photo;
  end if;
  if (p_assigned is not null or p_vendor is not null) then
    if not v_mgr then raise exception 'Only owners and managers assign tickets'; end if;
    update public.tickets set assigned_to = coalesce(p_assigned, assigned_to), vendor_id = coalesce(p_vendor, vendor_id),
      status = case when status = 'new' then 'assigned' else status end, updated_at = now() where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, from_status, to_status) values (k.org_id, k.id, 'assigned', k.status, case when k.status = 'new' then 'assigned' else k.status end);
    k.status := case when k.status = 'new' then 'assigned' else k.status end;
  end if;
  if p_cost is not null then
    if not v_mgr then raise exception 'Only owners and managers record costs'; end if;
    update public.tickets set cost = p_cost, updated_at = now() where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, note) values (k.org_id, k.id, 'cost', 'KSh ' || (p_cost / 100));
  end if;
  if p_status is not null and p_status <> k.status then
    if p_status not in ('new', 'assigned', 'in_progress', 'awaiting_tenant', 'done', 'cancelled') then raise exception 'Bad status'; end if;
    if p_status = 'done' and cardinality(k.after_photo_paths) = 0 then raise exception 'Add an "after" photo before closing the ticket'; end if;
    if p_status = 'cancelled' and not v_mgr then raise exception 'Only owners and managers cancel tickets'; end if;
    update public.tickets set status = p_status, updated_at = now(), closed_at = case when p_status in ('done', 'cancelled') then now() else null end where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, from_status, to_status) values (k.org_id, k.id, 'status', k.status, p_status);
    if k.tenancy_id is not null then
      insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, dedupe_key)
      select k.org_id, k.tenancy_id, t.tenant_id, 'other', 'ticket_update',
             jsonb_build_object('ticket_no', k.number::text, 'status', replace(p_status, '_', ' ')), 'ticket:' || k.id || ':' || p_status || ':' || extract(epoch from now())::bigint
      from public.tenancies t where t.id = k.tenancy_id;
    end if;
  end if;
  if coalesce(trim(p_note), '') <> '' then
    insert into public.ticket_events (org_id, ticket_id, kind, note) values (k.org_id, k.id, 'note', trim(p_note));
  end if;
end $$;

create or replace function public.create_ticket(p_unit uuid, p_title text, p_text text, p_photos text[], p_priority text) returns int
language plpgsql security definer set search_path = '' as $$
declare u record; v int; v_ten uuid; v_id uuid;
begin
  select un.id, un.org_id, un.property_id into u from public.units un where un.id = p_unit;
  if u.id is null or not app.can_see_property(u.org_id, u.property_id) or not app.has_role(u.org_id, array['owner', 'manager', 'caretaker']::public.member_role[]) then raise exception 'Not allowed'; end if;
  select id into v_ten from public.tenancies where unit_id = p_unit and status in ('active', 'notice') limit 1;
  v := app.next_ticket_number(u.org_id);
  insert into public.tickets (org_id, number, property_id, unit_id, tenancy_id, title, description, photo_paths, source, priority)
  values (u.org_id, v, u.property_id, p_unit, v_ten, trim(p_title), trim(coalesce(p_text, '')), coalesce(p_photos, '{}'),
          case when app.has_role(u.org_id, array['caretaker']::public.member_role[]) then 'caretaker' else 'manager' end, coalesce(p_priority, 'normal'))
  returning id into v_id;
  insert into public.ticket_events (org_id, ticket_id, kind, to_status) values (u.org_id, v_id, 'created', 'new');
  return v;
end $$;

-- Tenant confirms the fix or reopens it within 72 hours (portal).
create or replace function public.portal_ticket_feedback(p_tenant uuid, p_number int, p_ok boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare k record;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select tk.* into k from public.tickets tk join public.tenancies t on t.id = tk.tenancy_id where t.tenant_id = p_tenant and tk.number = p_number and tk.status = 'done';
  if k.id is null then raise exception 'Ticket not found'; end if;
  if k.closed_at < now() - interval '72 hours' then raise exception 'It''s more than 72 hours since this was closed. Please report a new problem.'; end if;
  if p_ok then
    update public.tickets set tenant_confirmed_at = now() where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, note, by_user, by_tenant) values (k.org_id, k.id, 'tenant_confirmed', coalesce(p_note, ''), null, true);
  else
    update public.tickets set status = 'in_progress', closed_at = null, reopened_count = reopened_count + 1, updated_at = now() where id = k.id;
    insert into public.ticket_events (org_id, ticket_id, kind, from_status, to_status, note, by_user, by_tenant) values (k.org_id, k.id, 'tenant_reopened', 'done', 'in_progress', coalesce(p_note, ''), null, true);
  end if;
end $$;

-- ── Inspections and deposits ──────────────────────────────────────────────────────────────
create or replace function public.save_inspection(p_inspection uuid, p_tenancy uuid, p_kind text, p_template text, p_items jsonb, p_complete boolean, p_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t record; v uuid := p_inspection; cur public.inspections;
begin
  select te.id, te.org_id, te.tenant_id, u.property_id into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy;
  if t.id is null or not app.can_see_property(t.org_id, t.property_id) or not app.has_role(t.org_id, array['owner', 'manager', 'caretaker']::public.member_role[]) then raise exception 'Not allowed'; end if;
  if v is null then
    insert into public.inspections (org_id, tenancy_id, kind, template, scheduled_for, items, status) values (t.org_id, p_tenancy, p_kind, coalesce(p_template, '1br'), p_date, coalesce(p_items, '[]'), 'scheduled') returning id into v;
  else
    select * into cur from public.inspections where id = v and tenancy_id = p_tenancy for update;
    if cur.id is null then raise exception 'Inspection not found'; end if;
    if cur.status = 'completed' then raise exception 'This inspection is completed and can''t be changed'; end if;
    update public.inspections set items = coalesce(p_items, items), status = case when p_complete then 'completed' else 'in_progress' end,
      completed_at = case when p_complete then now() end, completed_by = case when p_complete then auth.uid() end, scheduled_for = coalesce(p_date, scheduled_for) where id = v;
    if p_complete then
      insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, dedupe_key)
      values (t.org_id, p_tenancy, t.tenant_id, 'other', 'notice_broadcast', jsonb_build_object('message', 'Your ' || replace(cur.kind, '_', '-') || ' inspection report is ready. Please check and acknowledge it in your rent account.'), 'insp:' || v);
    end if;
  end if;
  return v;
end $$;

create or replace function public.portal_ack_inspection(p_tenant uuid, p_inspection uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.inspections i set tenant_ack_at = now() from public.tenancies t
  where i.id = p_inspection and t.id = i.tenancy_id and t.tenant_id = p_tenant and i.status = 'completed' and i.tenant_ack_at is null;
  if not found then raise exception 'Inspection not found'; end if;
end $$;

-- Deposit ledger: held → deductions (linked to inspection items) → refunded. Never more out than held.
create or replace function public.deposit_entry(p_tenancy uuid, p_kind text, p_amount bigint, p_reason text, p_inspection uuid, p_item text, p_ref text)
returns void language plpgsql security definer set search_path = '' as $$
declare t record; b record;
begin
  select te.id, te.org_id, u.property_id into t from public.tenancies te join public.units u on u.id = te.unit_id where te.id = p_tenancy;
  if t.id is null or not app.can_edit_property(t.org_id, t.property_id) then raise exception 'Not allowed'; end if;
  if p_kind not in ('held', 'deduction', 'refunded') or p_amount <= 0 then raise exception 'Bad entry'; end if;
  perform 1 from public.tenancies where id = p_tenancy for update;
  select * into b from public.deposit_balances where tenancy_id = p_tenancy;
  if p_kind in ('deduction', 'refunded') and p_amount > b.refund_due then raise exception 'That is more than the deposit still held (KSh %)', b.refund_due / 100; end if;
  if p_kind = 'deduction' and char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Give the reason for the deduction'; end if;
  insert into public.deposit_entries (org_id, tenancy_id, kind, amount, reason, inspection_id, item_key, reference) values (t.org_id, p_tenancy, p_kind, p_amount, trim(coalesce(p_reason, '')), p_inspection, p_item, p_ref);
end $$;

-- Public listing page data (/l/<slug>): published listings only.
create or replace function public.listing_by_slug(p_slug text) returns table (title text, description text, rent bigint, amenities text[], contact_phone text, property text, estate text, unit_type text, org text)
language sql stable security definer set search_path = '' as $$
  select l.title, l.description, l.rent, l.amenities, l.contact_phone, p.name, p.estate, u.type, o.name
  from public.listings l join public.units u on u.id = l.unit_id join public.properties p on p.id = u.property_id join public.organisations o on o.id = l.org_id
  where l.slug = p_slug and l.published
$$;

revoke all on function public.save_reading, public.confirm_reading, public.reject_reading, public.update_ticket, public.create_ticket, public.portal_ticket_feedback,
  public.save_inspection, public.portal_ack_inspection, public.deposit_entry from public, anon;
grant execute on function public.save_reading, public.confirm_reading, public.reject_reading, public.update_ticket, public.create_ticket,
  public.save_inspection, public.deposit_entry to authenticated;
revoke all on function public.portal_ticket_feedback, public.portal_ack_inspection from authenticated;
grant execute on function public.portal_ticket_feedback, public.portal_ack_inspection to rentife_jobs;
grant execute on function public.listing_by_slug(text) to anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['meter_readings', 'inspections', 'ticket_events', 'deposit_entries', 'tariffs'] loop
    execute format('grant select on public.%I to rentife_jobs', t);
    execute format('drop policy if exists jobs_read on public.%I', t);
    execute format('create policy jobs_read on public.%I for select to rentife_jobs using (true)', t);
  end loop;
end $$;
grant select on public.deposit_balances to rentife_jobs;
