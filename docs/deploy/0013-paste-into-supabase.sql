-- Paste into Supabase SQL Editor (Production). Safe to run twice.

create table if not exists public.domain_detachments (
  id uuid primary key default gen_random_uuid(),
  site_id uuid references public.sites (id) on delete set null,
  hostname text not null check (hostname = lower(hostname)),
  reason text not null check (reason in ('deleted', 'removed', 'changed', 'cancelled', 'expired')),
  status text not null default 'pending' check (status in ('pending', 'done', 'gave_up')),
  attempts integer not null default 0,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists domain_detachments_due_idx
  on public.domain_detachments (next_attempt_at) where status = 'pending';

create index if not exists domain_detachments_site_idx
  on public.domain_detachments (site_id, created_at desc);

alter table public.domain_detachments enable row level security;

revoke all on table public.domain_detachments from public, anon, authenticated;
grant select, insert, update, delete on table public.domain_detachments to service_role;

create or replace function public.detach_site_domain(p_site uuid, p_reason text)
returns table (hostname text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with gone as (
    delete from public.domains d where d.site_id = p_site
    returning d.hostname, d.alias_hostname
  ), names as (
    select g.alias_hostname as h from gone g where g.alias_hostname is not null
    union all
    select g.hostname from gone g
  ), queued as (
    insert into public.domain_detachments (site_id, hostname, reason)
    select p_site, n.h, p_reason from names n
    returning domain_detachments.hostname
  )
  select q.hostname from queued q;
end;
$$;

alter function public.detach_site_domain(uuid, text) owner to postgres;
revoke all on function public.detach_site_domain(uuid, text) from public, anon, authenticated;
grant execute on function public.detach_site_domain(uuid, text) to service_role;

create or replace function public.soft_delete_site(p_site uuid, p_owner uuid)
returns table (site_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  update public.sites
  set
    deleted_at = now(),
    purge_after = now() + interval '30 days',
    live_publish_id = null,
    updated_at = now()
  where id = p_site
    and owner_id = p_owner
    and deleted_at is null
  returning name into n;

  if n is null then
    raise exception 'site_gone' using errcode = 'ST001';
  end if;

  perform public.detach_site_domain(p_site, 'deleted');

  return query select n;
end;
$$;

alter function public.soft_delete_site(uuid, uuid) owner to postgres;
revoke all on function public.soft_delete_site(uuid, uuid) from public, anon, authenticated;
grant execute on function public.soft_delete_site(uuid, uuid) to service_role;

do $do$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version, name)
    select '0013', 'domain_detachments'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0013');
  end if;
end
$do$;