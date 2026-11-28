-- Stage 7/8: tenant portal links are HMAC-signed with the tenant's link version; bumping it revokes old links.
alter table public.tenants add column if not exists portal_link_version int not null default 1;
