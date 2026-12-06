-- resolve_host must reflect password_enabled immediately after a gate change.
-- STABLE allowed planners to reuse rows within a snapshot; use the default VOLATILE.
create or replace function public.resolve_host(h text)
returns table (
  site_id uuid,
  slug text,
  password_enabled boolean,
  gate_version integer,
  canonical_host text
)
language sql
security definer
set search_path = public
as $$
  with host as (
    select lower(btrim(h)) as value
  )
  select
    s.id,
    s.slug,
    s.password_enabled,
    s.gate_version,
    d.hostname
  from public.sites s
  left join public.domains d
    on d.site_id = s.id
   and d.status = 'connected'
  cross join host
  where s.deleted_at is null
    and s.live_publish_id is not null
    and (
      s.slug = host.value
      or d.hostname = host.value
      or d.alias_hostname = host.value
    )
  order by
    case
      when d.hostname = host.value then 0
      when d.alias_hostname = host.value then 1
      else 2
    end,
    s.id
  limit 1;
$$;

alter function public.resolve_host(text) owner to postgres;
revoke all on function public.resolve_host(text) from public;
grant execute on function public.resolve_host(text) to anon, authenticated, service_role;