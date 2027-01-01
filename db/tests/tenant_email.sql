-- Tenant email (db/040). Appended after rls.sql's helpers, inside one transaction that rolls back.
do $$
declare own uuid := gen_random_uuid(); o uuid; p uuid; u uuid; t uuid; te uuid; m uuid; w uuid; c uuid; r jsonb; failed boolean;
begin
  insert into auth.users (id, email, aud, role) values (own, 'mail-own@test.invalid', 'authenticated', 'authenticated');
  perform pg_temp.act(own);
  o := public.create_organisation('Mail Homes', 'individual', 'Mia Owner');
  insert into public.properties (org_id, name, code_prefix) values (o, 'Mail Court', 'MAI') returning id into p;
  r := public.import_register(p, '[{"label":"A1","tenant_name":"Tenant One","phones":["+254711000009"],"email":" One@Test.Invalid ","rent":1000000},{"label":"A2","tenant_name":"Tenant Two","phones":["+254711000010"],"rent":1000000}]');
  select tn.id, tt.id into t, te from public.tenants tn join public.tenancies tt on tt.tenant_id = tn.id where tn.org_id = o and tn.full_name = 'Tenant One';
  perform pg_temp.ok('Email: import keeps the address, tidied', (select email from public.tenants where id = t) = 'one@test.invalid');
  perform pg_temp.ok('Email: import still works without one', (select email is null from public.tenants where org_id = o and full_name = 'Tenant Two'));

  execute 'reset role';
  perform public.portal_set_email_updates(t, false);
  perform pg_temp.ok('Email: a tenant can turn emails off', (select email_opt_out_at is not null from public.tenants where id = t));
  perform pg_temp.act(own);
  update public.tenants set email = 'new@test.invalid', email_opt_out_at = null where id = t;
  perform pg_temp.ok('Email: a landlord can correct the address but not turn emails back on',
    (select email = 'new@test.invalid' and email_opt_out_at is not null from public.tenants where id = t));
  failed := false; begin perform public.portal_set_email_updates(t, true); exception when others then failed := true; end;
  perform pg_temp.ok('Email: nor through the tenant''s own function', failed);
  failed := false; begin perform public.outbox_email_event('x', 'failed', null); exception when others then failed := true; end;
  perform pg_temp.ok('Email: signed-in users can''t report deliveries', failed);
  execute 'reset role';
  perform public.portal_set_email_updates(t, true);
  perform pg_temp.ok('Email: the tenant can turn them back on', (select email_opt_out_at is null from public.tenants where id = t));

  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, channel, status, provider_ref, sent_at) values (o, te, t, 'notice', 'notice_broadcast', 'email', 'sent', 'em-1', now()) returning id into m;
  perform public.outbox_email_event('em-1', 'delivered', null);
  perform pg_temp.ok('Email: delivery is recorded', (select status = 'delivered' and delivered_at is not null from public.message_outbox where id = m));
  perform public.outbox_email_event('em-1', 'complained', null);
  perform pg_temp.ok('Email: a spam complaint turns emails off', (select email_opt_out_at is not null from public.tenants where id = t));

  insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, channel, status, provider_ref, sent_at) values (o, te, t, 'notice', 'notice_broadcast', 'whatsapp', 'sent', 'wa-1', now() - interval '7 hours') returning id into w;
  perform pg_temp.ok('WhatsApp: a failed delivery goes back in the queue once', public.outbox_fallback('wa-1', 'x') and not public.outbox_fallback('wa-1', 'x'));
  perform pg_temp.ok('WhatsApp: and remembers not to use WhatsApp again', (select status = 'queued' and tried = array['whatsapp'] from public.message_outbox where id = w));
  update public.message_outbox set status = 'sent', provider_ref = 'wa-2' where id = w;
  perform public.outbox_whatsapp_stale(6);
  perform pg_temp.ok('WhatsApp: no delivery report after 6 hours tries the next channel', (select status = 'queued' from public.message_outbox where id = w));

  insert into public.message_outbox (org_id, tenant_id, kind, template, vars, status) values (o, t, 'otp', 'otp', '{"code":"123456"}', 'sending') returning id into c;
  perform public.outbox_result(c, 'failed', 'email', null, null, null, null, null, 'busy', now() + interval '5 minutes');
  perform pg_temp.ok('Codes: kept while it will be tried again', (select vars ? 'code' from public.message_outbox where id = c));
  perform public.outbox_result(c, 'sent', 'email', '••••••', 'en', null, 'em-9', 0, null, null);
  perform pg_temp.ok('Codes: removed from the record once sent', (select not vars ? 'code' from public.message_outbox where id = c));
end $$;
