-- On Production, also run:
-- select version from supabase_migrations.schema_migrations where version = '0014';
-- (expect one row)

select
  to_regclass('public.client_links') is not null as links_table,
  to_regclass('public.client_link_opens') is not null as opens_table,
  coalesce(
    (select relrowsecurity from pg_class where oid = 'public.client_links'::regclass),
    false
  ) as links_rls,
  coalesce(
    (select relrowsecurity from pg_class where oid = 'public.client_link_opens'::regclass),
    false
  ) as opens_rls,
  to_regprocedure('public.record_client_link_open(uuid, text)') is not null as record_fn,
  exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'client_links'
      and policyname = 'client_links_owner_select'
  ) as owner_select_policy,
  has_table_privilege('authenticated', 'public.client_links', 'SELECT') as auth_can_select_links,
  not has_table_privilege('authenticated', 'public.client_links', 'INSERT') as auth_cannot_insert_links,
  not has_table_privilege('authenticated', 'public.client_links', 'UPDATE') as auth_cannot_update_links,
  not has_table_privilege('authenticated', 'public.client_links', 'DELETE') as auth_cannot_delete_links,
  not has_table_privilege('anon', 'public.client_links', 'SELECT') as anon_cannot_select_links,
  not has_function_privilege(
    'authenticated',
    'public.record_client_link_open(uuid, text)',
    'execute'
  ) as auth_cannot_record_open,
  has_function_privilege(
    'service_role',
    'public.record_client_link_open(uuid, text)',
    'execute'
  ) as service_can_record_open,
  exists (
    select 1
    from supabase_migrations.schema_migrations
    where version = '0014'
  ) as migration_recorded;