-- 036: Close Supabase's "rls_disabled_in_public" error on public.spatial_ref_sys.
-- That table belongs to the PostGIS extension (owned by supabase_admin, so RLS and grants on it cannot be changed
-- from here). It held only the standard list of map coordinate systems, and anon could read and write it through the API.
-- Rentife never used PostGIS: no column has a geometry or geography type. Removing the unused extension removes the table.
-- Plain DROP (no CASCADE): it fails, and changes nothing, if anything ever came to depend on PostGIS. Approved by the owner, 31 Dec 2026.
drop extension if exists postgis;
