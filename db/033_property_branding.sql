-- Property branding: an optional logo and brand colour per property, shown on the property pages,
-- rent receipts, the how-to-pay notice and the tenant portal. Logos are not personal data, so they live
-- in a public bucket; uploads go through the app's server (service role) after a permission check.
alter table public.properties add column if not exists logo_path text
  check (logo_path is null or logo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-[0-9]+\.(png|jpg)$');
alter table public.properties add column if not exists brand_color text
  check (brand_color is null or brand_color ~ '^#[0-9a-f]{6}$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-logos', 'property-logos', true, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
