-- On Production, also run:
-- select version from supabase_migrations.schema_migrations where version = '0015';
-- (expect one row)

select
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'submissions'
      and column_name = 'replied_at'
  ) as submissions_replied_at,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'submissions'
      and column_name = 'answers'
  ) as submissions_answers,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'sites'
      and column_name = 'custom_questions'
  ) as sites_custom_questions,
  has_column_privilege('authenticated', 'public.submissions', 'read_at', 'update')
    as auth_can_update_read_at,
  has_column_privilege('authenticated', 'public.submissions', 'replied_at', 'update')
    as auth_can_update_replied_at,
  not has_column_privilege('authenticated', 'public.submissions', 'message', 'update')
    as auth_cannot_update_message;