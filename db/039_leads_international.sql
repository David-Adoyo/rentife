-- 039: Setup requests from owners abroad. The leads table only accepted Kenyan mobiles, so diaspora owners could not
-- book. Any international number in E.164 form is accepted; Kenyan numbers must still be mobiles. Existing rows all pass.
alter table rentife.leads drop constraint if exists leads_phone_check;
alter table rentife.leads add constraint leads_phone_check
  check (phone ~ '^\+[1-9][0-9]{7,14}$' and (phone !~ '^\+254' or phone ~ '^\+254[17][0-9]{8}$'));
