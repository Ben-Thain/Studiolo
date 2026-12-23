-- Paste into Supabase SQL Editor (Production). Safe to run twice.
-- Prompt 12: enquiry workflow (client links, custom questions, replied state).

alter table public.submissions
  add column if not exists client_link_id uuid references public.client_links (id) on delete set null,
  add column if not exists client_link_label text,
  add column if not exists replied_at timestamptz,
  add column if not exists answers jsonb not null default '[]'::jsonb;

alter table public.submissions
  drop constraint if exists submissions_link_label_length,
  add constraint submissions_link_label_length check (
    client_link_label is null or char_length(client_link_label) between 1 and 60
  ),
  drop constraint if exists submissions_answers_array,
  add constraint submissions_answers_array check (
    jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) <= 2
  );

create index if not exists submissions_client_link_idx
  on public.submissions (client_link_id)
  where client_link_id is not null;

create index if not exists submissions_unreplied_idx
  on public.submissions (site_id, created_at)
  where replied_at is null;

alter table public.sites
  add column if not exists custom_questions jsonb not null default '[]'::jsonb;

alter table public.sites
  drop constraint if exists sites_custom_questions_array,
  add constraint sites_custom_questions_array check (
    jsonb_typeof(custom_questions) = 'array' and jsonb_array_length(custom_questions) <= 2
  );

revoke update (read_at) on table public.submissions from authenticated;
grant update (read_at, replied_at) on table public.submissions to authenticated;

grant select (custom_questions) on table public.sites to authenticated;
grant update (custom_questions) on table public.sites to authenticated;

do $do$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version)
    select '0015'
    where not exists (select 1 from supabase_migrations.schema_migrations where version = '0015');
  end if;
end
$do$;