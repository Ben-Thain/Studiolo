select
  to_regclass('public.client_room_messages') is not null as messages_table,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'client_links'
      and column_name = 'reply_code'
  ) as client_links_reply_code,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'client_links'
      and column_name = 'messages_seen_at'
  ) as client_links_messages_seen_at,
  (select count(*) from supabase_migrations.schema_migrations where version = '0017') as recorded;