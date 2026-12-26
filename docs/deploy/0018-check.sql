select
  to_regclass('public.ask_usage') is not null as usage_table,
  to_regprocedure('public.ask_usage_take(uuid,integer)') is not null as take_fn,
  to_regprocedure('public.ask_usage_refund(uuid)') is not null as refund_fn,
  (select count(*) from supabase_migrations.schema_migrations where version = '0018') as recorded;