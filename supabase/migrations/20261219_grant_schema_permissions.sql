-- Additive permission grants for Supabase PostgREST roles
-- Ensures service_role and authenticated users (subject to RLS) can access public tables.

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.exercises, public.foods, public.food_price_history, public.feature_flags to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
