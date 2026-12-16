-- Paste into Supabase SQL Editor (Production). Safe to run twice.

create table if not exists public.client_links (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  token text not null unique,
  name text not null,
  note text,
  pinned_element_id text,
  pinned_label text,
  show_prices boolean not null default false,
  services jsonb not null default '[]'::jsonb,
  currency text not null default 'GBP',
  hold_text text,
  hold_until date,
  active boolean not null default true,
  opens_count integer not null default 0,
  last_opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_links_token_format check (token ~ '^[a-z2-7]{16,}$'),
  constraint client_links_name_length check (char_length(name) between 1 and 60),
  constraint client_links_note_length check (note is null or char_length(note) between 1 and 140),
  constraint client_links_hold_pair check ((hold_text is null) = (hold_until is null)),
  constraint client_links_hold_length check (hold_text is null or char_length(hold_text) between 1 and 80),
  constraint client_links_services_array check (
    jsonb_typeof(services) = 'array' and jsonb_array_length(services) <= 5
  ),
  constraint client_links_currency check (currency in ('GBP', 'EUR', 'USD'))
);

create index if not exists client_links_site_idx on public.client_links (site_id, created_at desc);

create table if not exists public.client_link_opens (
  link_id uuid not null references public.client_links (id) on delete cascade,
  day date not null,
  visitor_hash text not null,
  primary key (link_id, day, visitor_hash)
);

alter table public.client_links enable row level security;
alter table public.client_link_opens enable row level security;

revoke all on table public.client_links, public.client_link_opens
from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.client_links to service_role;
grant select, insert, update, delete on table public.client_link_opens to service_role;

grant select on table public.client_links to authenticated;

drop policy if exists client_links_owner_select on public.client_links;
create policy client_links_owner_select
  on public.client_links
  for select
  to authenticated
  using (public.is_site_owner(site_id));

drop trigger if exists client_links_set_updated_at on public.client_links;
create trigger client_links_set_updated_at
  before update on public.client_links
  for each row
  execute function public.set_updated_at();

create or replace function public.record_client_link_open(link uuid, visitor text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted boolean := false;
begin
  insert into public.client_link_opens (link_id, day, visitor_hash)
  values (link, (timezone('utc', now()))::date, visitor)
  on conflict do nothing
  returning true into inserted;

  if inserted then
    update public.client_links
    set
      opens_count = opens_count + 1,
      last_opened_at = now(),
      updated_at = now()
    where id = link;
  end if;

  delete from public.client_link_opens
  where day < (timezone('utc', now()))::date - 2;

  return coalesce(inserted, false);
end;
$$;

alter function public.record_client_link_open(uuid, text) owner to postgres;
revoke all on function public.record_client_link_open(uuid, text) from public, anon, authenticated;
grant execute on function public.record_client_link_open(uuid, text) to service_role;

do $do$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version)
    select '0014'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0014');
  end if;
end
$do$;