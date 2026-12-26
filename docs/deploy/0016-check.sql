select
  to_regclass('public.client_room_todos') is not null as todos_table,
  to_regclass('public.client_room_deliverables') is not null as deliverables_table,
  to_regclass('public.client_room_files') is not null as files_table,
  to_regclass('public.client_room_testimonials') is not null as testimonials_table,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'client_links'
      and column_name = 'stage'
  ) as client_links_stage,
  (select count(*) from supabase_migrations.schema_migrations where version = '0016') as recorded;