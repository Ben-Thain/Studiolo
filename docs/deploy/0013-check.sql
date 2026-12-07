select
  to_regclass('public.domain_detachments') is not null as queue_table,
  to_regprocedure('public.detach_site_domain(uuid,text)') is not null as detach_fn,
  position('detach_site_domain' in pg_get_functiondef('public.soft_delete_site(uuid,uuid)'::regprocedure)) > 0 as delete_queues,
  (select count(*) from supabase_migrations.schema_migrations where version = '0013') as recorded;