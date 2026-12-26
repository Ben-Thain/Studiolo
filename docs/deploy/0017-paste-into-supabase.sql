-- Paste into Supabase SQL Editor (Production). Safe to run twice.

-- Prompt 12d: two-way email relay for client rooms.

alter table public.client_links
  add column if not exists reply_code text,
  add column if not exists messages_seen_at timestamptz;

create or replace function public._gen_reply_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'abcdefghijklmnopqrstuvwxyz234567';
  out text := '';
  i int;
begin
  for i in 1..8 loop
    out := out || substr(alphabet, 1 + floor(random() * 32)::int, 1);
  end loop;
  return out;
end;
$$;

create or replace function public.client_links_ensure_reply_code()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  code text;
  tries int := 0;
begin
  if new.reply_code is not null then
    return new;
  end if;
  loop
    tries := tries + 1;
    code := public._gen_reply_code();
    if not exists (select 1 from public.client_links where reply_code = code) then
      new.reply_code := code;
      return new;
    end if;
    if tries > 25 then
      raise exception 'could not allocate reply_code';
    end if;
  end loop;
end;
$$;

drop trigger if exists client_links_reply_code on public.client_links;
create trigger client_links_reply_code
  before insert on public.client_links
  for each row
  execute function public.client_links_ensure_reply_code();

do $$
declare
  r record;
  code text;
  tries int;
begin
  for r in select id from public.client_links where reply_code is null loop
    tries := 0;
    loop
      tries := tries + 1;
      code := public._gen_reply_code();
      begin
        update public.client_links set reply_code = code where id = r.id;
        exit;
      exception
        when unique_violation then
          if tries > 20 then raise exception 'reply_code backfill failed'; end if;
      end;
    end loop;
  end loop;
end
$$;

alter table public.client_links
  alter column reply_code set not null;

alter table public.client_links
  drop constraint if exists client_links_reply_code_check,
  add constraint client_links_reply_code_check check (reply_code ~ '^[a-z2-7]{8,32}$');

create unique index if not exists client_links_reply_code_uidx
  on public.client_links (reply_code);

create table if not exists public.client_room_messages (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.client_links (id) on delete cascade,
  author text not null check (author in ('pro', 'client')),
  source text not null check (source in ('app', 'email', 'page')),
  body text not null,
  sender_email text,
  email_message_id text,
  in_reply_to text,
  verified boolean not null default true,
  delivery_status text not null default 'received' check (
    delivery_status in ('sent', 'failed', 'received', 'not_sent')
  ),
  created_at timestamptz not null default now(),
  read_by_pro_at timestamptz,
  constraint client_room_messages_body_length check (char_length(body) between 1 and 10000),
  constraint client_room_messages_sender_email_length check (
    sender_email is null or char_length(sender_email) between 3 and 254
  )
);

create unique index if not exists client_room_messages_email_message_id_uidx
  on public.client_room_messages (email_message_id)
  where email_message_id is not null;

create index if not exists client_room_messages_link_created_idx
  on public.client_room_messages (link_id, created_at);

create index if not exists client_room_messages_unread_idx
  on public.client_room_messages (link_id)
  where read_by_pro_at is null
    and author = 'client'
    and verified = true;

alter table public.client_room_messages enable row level security;

revoke all on table public.client_room_messages from public, anon, authenticated;
grant select on table public.client_room_messages to authenticated;
grant select, insert, update, delete on table public.client_room_messages to service_role;

create policy client_room_messages_owner_select
  on public.client_room_messages
  for select
  to authenticated
  using (
  exists (
    select 1
    from public.client_links cl
    where cl.id = link_id and public.is_site_owner(cl.site_id)
  ));
do $do$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version)
    select '0017'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0017');
  end if;
end
$do$;
