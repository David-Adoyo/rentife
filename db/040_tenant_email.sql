-- 040: Tenant messages by WhatsApp first, then email (then SMS, if it is ever switched on).

-- A tenant who turned emails off. Only the tenant can change this (portal or the link in each email): a landlord can
-- correct the address but can't switch emails back on.
alter table public.tenants add column if not exists email_opt_out_at timestamptz;
create or replace function app.keep_email_choice() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    new.email_opt_out_at := case when tg_op = 'UPDATE' then old.email_opt_out_at end;
  end if;
  return new;
end $$;
drop trigger if exists keep_email_choice on public.tenants;
create trigger keep_email_choice before insert or update on public.tenants for each row execute function app.keep_email_choice();

-- Channels already tried for a message, so a failed WhatsApp delivery goes on to email instead of repeating.
alter table public.message_outbox add column if not exists tried text[] not null default '{}';
create index if not exists outbox_provider_ref on public.message_outbox (provider_ref) where provider_ref is not null;

-- As before, and the sign-in code is removed from the row once it has been handled (it was readable in vars).
create or replace function public.outbox_result(p_id uuid, p_status text, p_channel text, p_body text, p_lang text, p_last3 text,
                                                p_provider_ref text, p_cost int, p_error text, p_retry_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.message_outbox set
    status = case when p_retry_at is not null then 'queued' else p_status end,
    scheduled_for = coalesce(p_retry_at, scheduled_for),
    channel = coalesce(p_channel, channel), body = coalesce(p_body, body), lang = coalesce(p_lang, lang), to_last3 = coalesce(p_last3, to_last3),
    provider_ref = coalesce(p_provider_ref, provider_ref), cost_cents = coalesce(p_cost, cost_cents), error = p_error,
    vars = case when kind = 'otp' and p_retry_at is null then vars - 'code' else vars end,
    sent_at = case when p_status in ('sent', 'simulated') and p_retry_at is null then now() else sent_at end
  where id = p_id;
end $$;
update public.message_outbox set vars = vars - 'code' where kind = 'otp' and vars ? 'code' and status not in ('queued', 'sending');

-- Tenant's own choice about emails.
create or replace function public.portal_set_email_updates(p_tenant uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.tenants set email_opt_out_at = case when p_on then null else coalesce(email_opt_out_at, now()) end, updated_at = now()
  where id = p_tenant and (email_opt_out_at is null) <> p_on returning org_id into v_org;
  if v_org is not null then
    insert into public.audit_log (org_id, actor, action, entity, entity_id, after)
    values (v_org, null, 'tenant_email_updates', 'tenants', p_tenant, jsonb_build_object('on', p_on));
  end if;
end $$;

-- Delivery reports from the email service. A spam complaint also turns emails off for that tenant.
create or replace function public.outbox_email_event(p_provider_ref text, p_event text, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.message_outbox;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  select * into m from public.message_outbox where provider_ref = p_provider_ref and channel = 'email' for update;
  if m.id is null then return; end if;
  if p_event = 'delivered' and m.status = 'sent' then
    update public.message_outbox set status = 'delivered', delivered_at = now(), error = null where id = m.id;
  elsif p_event = 'failed' then
    update public.message_outbox set status = 'failed', error = p_error where id = m.id;
  elsif p_event = 'complained' and m.tenant_id is not null then
    perform public.portal_set_email_updates(m.tenant_id, false);
  end if;
end $$;

-- A WhatsApp message that was accepted but not delivered goes back in the queue for the next channel. A late report
-- changes nothing once the message has moved on.
create or replace function public.outbox_fallback(p_provider_ref text, p_error text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.message_outbox set status = 'queued', scheduled_for = now(), tried = array_append(tried, 'whatsapp'), provider_ref = null, error = p_error
  where provider_ref = p_provider_ref and channel = 'whatsapp' and status = 'sent' and kind <> 'otp';
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- WhatsApp messages with no delivery report after some hours (phone off, no data): try the next channel once.
create or replace function public.outbox_whatsapp_stale(p_hours int) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.is_jobs_service() then raise exception 'Not allowed'; end if;
  update public.message_outbox set status = 'queued', scheduled_for = now(), tried = array_append(tried, 'whatsapp'), provider_ref = null, error = 'Not delivered by WhatsApp'
  where channel = 'whatsapp' and status = 'sent' and kind <> 'otp' and sent_at between now() - interval '48 hours' and now() - make_interval(hours => greatest(p_hours, 1));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.portal_set_email_updates(uuid, boolean), public.outbox_email_event(text, text, text), public.outbox_fallback(text, text), public.outbox_whatsapp_stale(int) from public, anon, authenticated;
grant execute on function public.portal_set_email_updates(uuid, boolean), public.outbox_email_event(text, text, text), public.outbox_fallback(text, text), public.outbox_whatsapp_stale(int) to rentife_jobs;

-- Register import: optional tenant email.
create or replace function public.import_register(p_property uuid, p_rows jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_org uuid; v_prefix text; v_due smallint; v_grace smallint;
  r jsonb; v_unit uuid; v_tenant uuid; v_code text; n_units int := 0; n_tenants int := 0;
begin
  select org_id, code_prefix, default_due_day, default_grace_days into v_org, v_prefix, v_due, v_grace
    from public.properties where id = p_property;
  if v_org is null then raise exception 'Property not found'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'Nothing to import'; end if;
  if jsonb_array_length(p_rows) > 1000 then raise exception 'Import at most 1,000 rows at a time'; end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    v_code := upper(coalesce(nullif(trim(r ->> 'unit_code'), ''), v_prefix || '-' || app.norm_code(r ->> 'label')));
    if exists (select 1 from public.unit_codes c where c.org_id = v_org and c.code_norm = app.norm_code(v_code)) then
      raise exception 'Unit code % is already used by another unit', v_code;
    end if;
    insert into public.units (org_id, property_id, label, unit_code, type, rent_amount, deposit_amount, floor)
    values (v_org, p_property, upper(trim(r ->> 'label')), v_code, coalesce(nullif(r ->> 'type', ''), 'other'),
            coalesce((r ->> 'rent')::bigint, 0), coalesce((r ->> 'deposit')::bigint, 0), coalesce(r ->> 'floor', ''))
    returning id into v_unit;
    n_units := n_units + 1;

    if coalesce(trim(r ->> 'tenant_name'), '') <> '' then
      insert into public.tenants (org_id, full_name, phones, email, national_id_last4, preferred_language)
      values (v_org, trim(r ->> 'tenant_name'),
              coalesce(array(select jsonb_array_elements_text(r -> 'phones')), '{}'),
              nullif(lower(trim(r ->> 'email')), ''),
              nullif(r ->> 'id_last4', ''),
              coalesce(nullif(r ->> 'language', ''), 'en')::public.lang)
      returning id into v_tenant;
      insert into public.tenancies (org_id, unit_id, tenant_id, start_date, rent_amount, deposit_amount, due_day, grace_days)
      values (v_org, v_unit, v_tenant, coalesce((r ->> 'move_in')::date, current_date),
              coalesce((r ->> 'rent')::bigint, 0), coalesce((r ->> 'deposit')::bigint, 0),
              coalesce((r ->> 'due_day')::smallint, v_due), v_grace);
      n_tenants := n_tenants + 1;
    end if;
  end loop;
  return jsonb_build_object('units', n_units, 'tenants', n_tenants);
end $$;
