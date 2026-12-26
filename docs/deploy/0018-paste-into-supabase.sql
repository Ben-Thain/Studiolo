-- Paste into Supabase SQL Editor (Production). Safe to run twice.

create table if not exists public.ask_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);

alter table public.ask_usage enable row level security;

revoke all on table public.ask_usage from public, anon, authenticated;
grant select, insert, update, delete on table public.ask_usage to service_role;

create or replace function public.ask_usage_take(p_user uuid, p_limit integer)
returns table (ok boolean, n_used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  d date := (now() at time zone 'Europe/London')::date;
  n integer;
begin
  if p_limit < 1 then
    raise exception 'ask limit is invalid' using errcode = 'ST006';
  end if;
  insert into public.ask_usage as u (user_id, day, used)
  values (p_user, d, 1)
  on conflict (user_id, day) do update
  set used = u.used + 1
  where u.used < p_limit
  returning u.used into n;
  if n is null then
    select u.used into n from public.ask_usage u where u.user_id = p_user and u.day = d;
    return query select false, coalesce(n, p_limit);
  end if;
  return query select true, n;
end;
$$;

create or replace function public.ask_usage_refund(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.ask_usage
  set used = used - 1
  where user_id = p_user
    and day = (now() at time zone 'Europe/London')::date
    and used > 0;
$$;

create or replace function public.ask_usage_today(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select used from public.ask_usage where user_id = p_user and day = (now() at time zone 'Europe/London')::date),
    0
  );
$$;

alter function public.ask_usage_take(uuid, integer) owner to postgres;
revoke all on function public.ask_usage_take(uuid, integer) from public, anon, authenticated;
grant execute on function public.ask_usage_take(uuid, integer) to service_role;

alter function public.ask_usage_refund(uuid) owner to postgres;
revoke all on function public.ask_usage_refund(uuid) from public, anon, authenticated;
grant execute on function public.ask_usage_refund(uuid) to service_role;

alter function public.ask_usage_today(uuid) owner to postgres;
revoke all on function public.ask_usage_today(uuid) from public, anon, authenticated;
grant execute on function public.ask_usage_today(uuid) to service_role;

do $do$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version)
    select '0018'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0018');
  end if;
end
$do$;