-- Stage 9 fixes: tickets link to their unit (so pages can show the unit code); tidy numbers on meter charges.
alter table public.tickets drop constraint if exists tickets_unit_fk;
alter table public.tickets add constraint tickets_unit_fk foreign key (unit_id) references public.units(id) on delete set null;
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
