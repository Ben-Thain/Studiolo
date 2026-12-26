-- Prompt 12c: client rooms (Pitch → Active → Done).

alter table public.client_links
  add column if not exists stage text not null default 'pitch',
  add column if not exists project_label text,
  add column if not exists client_email text,
  add column if not exists proposal_summary text,
  add column if not exists price_text text,
  add column if not exists accepted_at timestamptz,
  add column if not exists stripe_url text,
  add column if not exists booking_url text,
  add column if not exists phone text,
  add column if not exists whatsapp text,
  add column if not exists reference_notes text,
  add column if not exists submission_id uuid references public.submissions (id) on delete set null,
  add column if not exists done_at timestamptz,
  add column if not exists handover_downloaded_at timestamptz;

alter table public.client_links
  drop constraint if exists client_links_stage_check,
  add constraint client_links_stage_check check (stage in ('pitch', 'active', 'done')),
  drop constraint if exists client_links_project_label_length,
  add constraint client_links_project_label_length check (
    project_label is null or char_length(project_label) between 1 and 80
  ),
  drop constraint if exists client_links_client_email_length,
  add constraint client_links_client_email_length check (
    client_email is null or char_length(client_email) between 3 and 254
  ),
  drop constraint if exists client_links_proposal_summary_length,
  add constraint client_links_proposal_summary_length check (
    proposal_summary is null or char_length(proposal_summary) between 1 and 2000
  ),
  drop constraint if exists client_links_price_text_length,
  add constraint client_links_price_text_length check (
    price_text is null or char_length(price_text) between 1 and 40
  ),
  drop constraint if exists client_links_stripe_url_length,
  add constraint client_links_stripe_url_length check (
    stripe_url is null or char_length(stripe_url) between 8 and 300
  ),
  drop constraint if exists client_links_booking_url_length,
  add constraint client_links_booking_url_length check (
    booking_url is null or char_length(booking_url) between 8 and 300
  ),
  drop constraint if exists client_links_phone_length,
  add constraint client_links_phone_length check (
    phone is null or char_length(phone) between 3 and 300
  ),
  drop constraint if exists client_links_whatsapp_length,
  add constraint client_links_whatsapp_length check (
    whatsapp is null or char_length(whatsapp) between 3 and 300
  ),
  drop constraint if exists client_links_reference_notes_length,
  add constraint client_links_reference_notes_length check (
    reference_notes is null or char_length(reference_notes) between 1 and 5000
  );

create index if not exists client_links_submission_idx
  on public.client_links (submission_id)
  where submission_id is not null;

create index if not exists client_links_stage_idx
  on public.client_links (site_id, stage, created_at desc);

create table if not exists public.client_room_todos (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.client_links (id) on delete cascade,
  label text not null,
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  constraint client_room_todos_label_length check (char_length(label) between 1 and 140)
);

create index if not exists client_room_todos_link_idx
  on public.client_room_todos (link_id, position);

create table if not exists public.client_room_deliverables (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.client_links (id) on delete cascade,
  title text not null,
  note text,
  status text not null default 'waiting',
  client_note text,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint client_room_deliverables_title_length check (char_length(title) between 1 and 120),
  constraint client_room_deliverables_note_length check (
    note is null or char_length(note) between 1 and 1000
  ),
  constraint client_room_deliverables_client_note_length check (
    client_note is null or char_length(client_note) between 1 and 1000
  ),
  constraint client_room_deliverables_status_check check (
    status in ('waiting', 'approved', 'changes_requested')
  )
);

create unique index if not exists client_room_deliverables_one_current_idx
  on public.client_room_deliverables (link_id)
  where is_current;

create index if not exists client_room_deliverables_link_idx
  on public.client_room_deliverables (link_id, created_at desc);

create table if not exists public.client_room_files (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.client_links (id) on delete cascade,
  kind text not null,
  deliverable_id uuid references public.client_room_deliverables (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime text,
  size_bytes bigint,
  created_at timestamptz not null default now(),
  constraint client_room_files_kind_check check (kind in ('deliverable', 'shared', 'handover')),
  constraint client_room_files_name_length check (char_length(file_name) between 1 and 200),
  constraint client_room_files_size_check check (
    size_bytes is null or (size_bytes > 0 and size_bytes <= 26214400)
  )
);

create index if not exists client_room_files_link_idx
  on public.client_room_files (link_id, kind, created_at desc);

create table if not exists public.client_room_testimonials (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.client_links (id) on delete cascade,
  body text not null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_room_testimonials_body_length check (char_length(body) between 1 and 1000),
  constraint client_room_testimonials_name_length check (char_length(name) between 1 and 120),
  constraint client_room_testimonials_link_unique unique (link_id)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-room-files',
  'client-room-files',
  false,
  26214400,
  array[
    'image/webp', 'image/avif', 'image/jpeg', 'image/png', 'image/gif',
    'application/pdf',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel',
    'text/plain'
  ]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.client_room_todos enable row level security;
alter table public.client_room_deliverables enable row level security;
alter table public.client_room_files enable row level security;
alter table public.client_room_testimonials enable row level security;

revoke all on table public.client_room_todos,
  public.client_room_deliverables,
  public.client_room_files,
  public.client_room_testimonials
from public, anon, authenticated, service_role;

grant select, insert, update, delete on table public.client_room_todos to service_role;
grant select, insert, update, delete on table public.client_room_deliverables to service_role;
grant select, insert, update, delete on table public.client_room_files to service_role;
grant select, insert, update, delete on table public.client_room_testimonials to service_role;

grant select on table public.client_room_todos to authenticated;
grant select on table public.client_room_deliverables to authenticated;
grant select on table public.client_room_files to authenticated;
grant select on table public.client_room_testimonials to authenticated;

create policy client_room_todos_owner_select
  on public.client_room_todos
  for select
  to authenticated
  using (
  exists (
    select 1
    from public.client_links cl
    where cl.id = link_id and public.is_site_owner(cl.site_id)
  ));

create policy client_room_deliverables_owner_select
  on public.client_room_deliverables
  for select
  to authenticated
  using (
  exists (
    select 1
    from public.client_links cl
    where cl.id = link_id and public.is_site_owner(cl.site_id)
  ));

create policy client_room_files_owner_select
  on public.client_room_files
  for select
  to authenticated
  using (
  exists (
    select 1
    from public.client_links cl
    where cl.id = link_id and public.is_site_owner(cl.site_id)
  ));

create policy client_room_testimonials_owner_select
  on public.client_room_testimonials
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
    select '0016'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0016');
  end if;
end
$do$;
