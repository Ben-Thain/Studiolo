# Studiolo

Freeform personal-site editor. One account owns many sites; each site has its own pages, slug, settings, password, domain, submissions, and stats. Desktop and Mobile layouts share content and store position, size, and hidden per layout.

This repository is the Next.js app for the existing Vercel project `studiolo` in team `ben-thain-s-projects`. Prompt 00 is the scaffold. Prompts 02a–02c add the database schema, functions, row level security, column grants, the private `site-assets` storage bucket and the local seed. Prompt 03a adds sign-in (email magic link and Google), the auth guards and the public landing page. Prompt 03b adds the home shell (Sites, Account, Plan) and the app 404. Prompt 04a adds creating and duplicating sites and the site shell with read-only placeholders for each area. Prompt 04b adds soft delete, Undo, Recently deleted and restore. Prompt 05 adds the headless editor model under `src/editor/` (commands, grid, autosave, undo); the desktop editor UI is prompt 06.

## Scripts

```bash
npm install
cp .env.example .env.local
npm run dev
npm run lint
npm run typecheck
npm run format:check
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
npm run db:check
```

`npm run dev` serves [http://localhost:3000](http://localhost:3000). Public env defaults to that origin when the variables are unset outside production.

`npm run db:check` resets the local database named `studiolo_check`, applies `supabase/migrations`, and runs `supabase/checks/rls_and_constraints.sql`. It refuses any host other than localhost. It does not run in CI and it does not connect to a hosted Supabase project. Create the database once with `createdb studiolo_check`. The default URL is `postgresql:///studiolo_check`; override it with `LOCAL_DB_URL` when the socket needs a host, for example `LOCAL_DB_URL=postgresql://127.0.0.1/studiolo_check`. Without the Supabase CLI, the script creates a stub `auth.users` table and the `anon`, `authenticated`, and `service_role` roles. `supabase/seed.sql` is local sample data (`@example.com` only): Sam Carter (`sam@example.com`) with Riverton House (live, password on, custom domain, five pages, four submissions, a week of views), North Light (live) and Mara Lind (draft). It runs in one transaction and refuses to run when any non-`@example.com` account exists. After the first checks run, `db:check` loads that seed, runs the checks twice more (after seeding, then again to prove they are re-runnable: they clean up every fixture user, slug, storage object and rate-limit bucket they create and never touch the seeded account), and finally runs `delete from auth.users`. `profiles`, `sites`, `site_publishes`, `assets`, `pages`, `sections`, `elements`, `element_layouts`, `submissions`, `page_views_daily`, and `domains` must be empty afterwards.

The stub also mirrors two hosted-Supabase behaviours so the checks are honest: default privileges grant every new public table and function to `anon`, `authenticated` and `service_role` (the migrations revoke what each role must not have), and a minimal `storage` schema (`buckets`, `objects` with RLS on, `foldername()`) stands in for Supabase Storage. The checks then run as the real API roles (`set role anon` / `authenticated` / `service_role` with `request.jwt.claim.sub`) and assert every policy and grant.

### Database access rules (02c)

- Every table has RLS on. `anon` can read `reserved_slugs` and nothing else; live sites are rendered by the server with the service role.
- The signed-in owner can read every `sites` column except `password_hash`, so `select("*")` on `sites` fails for them. Use `SITE_OWNER_SELECT` from `src/types/database.ts`. Owners may update only `SITE_OWNER_UPDATE_COLUMNS`; draft columns change through `save_draft`; publish, password, lock and delete columns are written by server actions with the service role after an ownership check.
- A soft-deleted site stays visible to its owner (Recently deleted) but cannot be updated, and its pages, elements, submissions, assets, stats and storage objects are not readable until `restore_site` runs.
- `site-assets` is private (8 MB, webp/avif/jpeg/png). Owners read and write `{site_id}/…` for their own non-deleted sites; `anon` has no access.
- `assets` rows: owners can only read and delete them. The server creates and finalises rows with the service role after an ownership check (upload in prompt 06, duplicate in prompt 04a). `assets_path_in_site` pins `path` to `{site_id}/draft/{id}.{webp|avif|jpg|jpeg|png}`, so a row can never point into another site's folder.
- `save_draft` may name only the new home page (`is_home: true`); it clears the old one. Two homes in one payload is `ST010`.

### Before prompt 03 (Ben)

This environment cannot reach Supabase, so the checks were run against local Postgres 17 with the stub above. Before prompt 03 is accepted, run them once against the real Supabase stack:

```bash
supabase db reset
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/checks/rls_and_constraints.sql
```

`supabase/config.toml` is the stock `supabase init` file (`project_id = "studiolo"`, `[db.seed]` enabled with `sql_paths = ["./seed.sql"]`), so `supabase db reset` applies the migrations and then the seed; the checks pass after seeding. Every line must print `ok:` and the script must exit 0. `$DB_URL` is the local Supabase CLI database URL (`supabase status`), never the hosted project.

**Never seed the hosted project.** Do not run `supabase db push --include-seed` (or any seed command) against hosted Supabase: `seed.sql` is local `@example.com` sample data only.

## Auth (03a)

- Routes: `/` (public landing; signed-in visitors go to `/sites`; `?ref=<slug>` is accepted and ignored), `/login`, `/signup`, `/auth/callback`, `/auth/expired` are public. `/sites`, `/account`, `/plan` and everything under them need a session; signed-out requests go to `/login?next=<path>`. `next` is only honoured when it is a same-origin relative path (starts with `/`, not `//` or `/\`).
- `src/middleware.ts` refreshes the Supabase session on app hosts and app routes only (anon key, no UI, no service role). It must live in `src/` because the app uses `src/app`; a root `middleware.ts` is ignored. Pages also check the session on the server (`requireUser`).
- Email sign-in is a magic link (`signInWithOtp`, new addresses get an account). `/auth/callback` exchanges the PKCE code (or verifies a `token_hash`) and redirects to `next` or `/sites`; any failure lands on `/auth/expired`. Raw auth errors are never shown.
- `next` is checked again after URL normalisation and after each further percent-decoding, so dot-segment tricks (`/.//evil.com`, `/%2e%2e//evil.com`, `/%252e%252e//evil.com`) are refused, and the callback only redirects to a URL on its own origin.
- The callback redirects on `NEXT_PUBLIC_APP_URL` in production. It uses the request's host only when that host is this deployment's `VERCEL_URL` or `VERCEL_BRANCH_URL` (or, in development, the app host or its loopback alias on the same port). `Host` / `X-Forwarded-Host` cannot move it anywhere else.
- Google: the sign-in pages read `/auth/v1/settings` (anon key, cached for a minute in production). With the provider off the button is disabled and reads "Google sign-in isn't set up yet" instead of sending people to Supabase's raw error.
- The last email used is kept in `sessionStorage` for this tab only, to prefill `/auth/expired`.
- Guarded pages render per request (`connection()`), so `npm run build` works without env; a production server without `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_ROOT_DOMAIN` fails each request with a clear error.

Supabase settings (Ben, in the dashboard; nothing here changes them):

- Authentication → URL Configuration: Site URL `https://<app host>`; Redirect URLs `https://<app host>/auth/callback`, `http://localhost:3000/auth/callback`, and the Vercel preview pattern `https://*-ben-thain-s-projects.vercel.app/auth/callback` if previews should sign in.
- Authentication → Providers → Google: enable with a Google OAuth client whose authorised redirect URI is `https://<project>.supabase.co/auth/v1/callback`.
- The default magic-link email template works with the PKCE flow.

## Home shell (03b)

- `src/app/(app)/(home)/layout.tsx`: the account-level home sidebar (Sites, Account, Plan; trial line and account row at the bottom; no site list) from 900px, and the home nav bar plus tab bar below it. Every read and write runs as the signed-in user through RLS; nothing uses the service role.
- `/sites` lists the user's sites where `deleted_at is null`, selected with `SITE_OWNER_SELECT`, most recently edited first. Rows are real links to `/sites/[id]`.
- Another user's, a deleted or an unknown site id renders the app 404 (`src/app/not-found.tsx`, HTTP 404, `noindex`), never a 403.
- `/account`: name and form-notification email save to `profiles` (the database also enforces them: `0005_profile_checks.sql`, a name of 1–80 characters after trimming or `''` for "not set", and a notification address of at most 254 characters or null). **The notification address is not verified**: the owner can enter any address. Prompt 12 must verify it (or mail only the login email) before sending submissions to it. The login email change goes through Supabase's confirm flow (`auth.updateUser`, "Check both inboxes to confirm the change"). **Delete account** (prompt 15) is permanent: it detaches domains, clears storage, deletes the auth user (cascading profiles and sites) and signs you out to `/` with a one-time notice. Unlike a single-site delete, there is no Undo.
- `/plan`: copy lives in `src/content/plan.ts` (unconfirmed by Ben). The 7-day trial is display only (`src/lib/trial.ts`): no prices, no payment, nothing locks when it ends, and `profiles.plan` stays unread.
- Dates are en-GB in the viewer's time zone (`Today, 09:42`, `6 Nov`).

## Sites (04a)

- **Create.** With no sites, `/sites` is the "Create your first site" form; otherwise New site (or `/sites?new=1`, the mobile +) opens the dialog. The address is derived from the name (`src/lib/sites/slug.ts`) and checked as you type (`checkSlug` in `src/app/(app)/sites/actions.ts`: format, then 60 checks a minute per user through `rate_limit_hit('slug:<user id>', 60, 60)`, then `reserved_slugs`, the `slug_is_free` RPC and, if taken, one `first_free_slug` query for the "Use …-2" suggestion; over the limit the form shows a quiet note and Create site still checks). It is never changed silently. `createSite` calls `create_site(p_name, p_slug, p_changes)` (`0007_sites_fixes.sql`, `security invoker`, as the signed-in user under RLS), which inserts the site and writes the starter content (`src/lib/sites/starter.ts`: Home and Contact pages, a site-wide Header, an Intro with heading, text and an empty hero image, and a contact form) through `save_draft` at revision 0 in one transaction, so a failure leaves no site. Then it opens the editor on the home page.
- **Duplicate.** `duplicateSite` checks ownership as the user, then calls `duplicate_site(p_site, p_owner)` (`0006_duplicate_site.sql`, `security definer`, executable by `service_role` only) with the service role. In one transaction it copies the site as a draft ("Copy of …", a free `copy-of-…` address), with its pages, sections, elements, layouts and asset rows under new ids, and remaps image `assetId`s, page links and the social image and favicon. Two duplicates by the same owner queue on an advisory lock and a clash on the address moves to the next suffix (0007). The server then copies the storage object of every asset row (`asset_paths`) by name, then any other `{old}/draft/*` object found by listing. If any copy fails, including a missing file, it removes the copies and the new site. The row is highlighted (`#FAFAFA`) for about 4 seconds, with the toast "Duplicated {name}. The copy is a draft." and an Open editor action.
- **Site shell** (`src/components/sites/site-shell.tsx`): ‹ Sites, then Editor, Pages, Submissions, Stats and Settings, plus a Layers slot in the Editor only. The top bar shows the name and status, Open editor (the last page opened in this browser, otherwise Home) and Publish, which is shown but disabled until prompt 09. Below 900px, a nav bar whose title opens the site menu sheet. `/sites/[id]` redirects to the editor on the home page. Unknown page and submission ids are 404s.
- The editor and the Pages, Submissions, Stats, Settings and Custom domain areas are read-only placeholders that show the site's real data until their prompts (06, 07, 08, 11, 12, 13). `src/lib/sites/hooks.ts` holds no-op `invalidateSiteCaches` and `detachSiteDomain` for 09 and 11 (the Vercel detach call is prompt 11; the `domains` row is removed on delete in `soft_delete_site`, `0008`).
- `src/lib/addresses.ts` is the one place addresses are built (`{slug}.studiolo.page` once `NEXT_PUBLIC_WILDCARD_READY` is set, otherwise `{app}/s/{slug}`).

## Sites delete and restore (04b)

- **Delete.** The row ⋯ menu opens a type-to-confirm dialog (extra line when the site has a domain row). `deleteSite` checks ownership as the user, then `soft_delete_site` (`0008_soft_delete_site.sql`, service role only) sets `deleted_at` and `purge_after` with database `now()`, clears `live_publish_id`, and deletes the site's `domains` row. Hook failures after that write are logged and still show the Undo toast. Undo and Restore call `restore_site` (service role); a restored site is always a Draft and never gets its domain back.
- **Recently deleted.** `/sites/deleted` lists restorable sites (`deleted_at` set and `purge_after > now()`), ordered by `deleted_at` desc; when there are none, it redirects to `/sites`. A quiet link under the Sites table (and under the empty-state create form when count > 0) shows the count and links there. Soft-deleted sites stay there for **30 days** before the daily `/api/cron/purge-sites` job hard-deletes them and frees the slug (only when both `purge_after` and `deleted_at` are older than the window).
- **Undo toast.** `"{name} deleted"` with Undo for 10 seconds (pauses on hover/focus). Focus returns to the Sites table, or to the empty-state name field when the last site was deleted.

## e2e

e2e needs local Postgres (as for `db:check`, with `PGHOST`/`PGUSER` set) and the [PostgREST](https://postgrest.org) binary on `PATH` or in `POSTGREST_BIN`. Playwright starts three local servers:

- `scripts/e2e-stack.sh` resets the local database `studiolo_e2e` (the `db:check` stub in `scripts/local-stub.sql`, the migrations and the seed; it refuses any other database or a non-local host) and runs PostgREST on 127.0.0.1:54398.
- `tests/e2e/mock-auth-server.mjs` stands in for Supabase Auth and the API gateway: it signs real HS256 JWTs with a test-only key that the local PostgREST verifies, keeps users in the database's `auth.users` (so `sam@example.com` signs in to the seeded sites and new addresses sign up), and proxies `/rest/v1` to PostgREST. It sends no email and calls no third party.
- `npm run dev` on 127.0.0.1:3000, pointed at the mock. `playwright.config.ts` gives it a local-only `SUPABASE_SERVICE_ROLE_KEY` (an HS256 `service_role` JWT signed with the test key) so Duplicate runs for real against the local database. The mock also stands in for the parts of Supabase Storage that Duplicate uses (`list`, `copy`, `remove`, backed by `storage.objects`; service role only), plus test-only `/__seed-asset`, `/__fail-copy` and `/__objects` helpers.

Not covered by tests: real Supabase Auth (GoTrue) and its email-change emails, real Supabase Storage (object bytes are not copied by the mock), real email delivery, real Google OAuth, the Supabase API gateway, cookies on the production domain, and Supabase's own rate limits.

## Manual steps

- Create a Git repo and connect it to the existing Vercel project `studiolo` (`npx vercel link --yes --project studiolo --scope ben-thain-s-projects`).
- Add the Supabase integration from the Vercel Marketplace so Supabase env vars sync to `studiolo`.
- After prompt 02: apply migrations and run `supabase/checks/rls_and_constraints.sql`.
- Before prompt 03: enable Google OAuth in Supabase; add site URL + redirect URLs (local and production).
- Before prompt 10: generate `SITE_GATE_SECRET` and `IP_HASH_SALT` (`openssl rand -base64 32`) as server-only env vars.
- Before prompt 11: create a Vercel access token scoped to the team and set `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` (server-only); set `CRON_SECRET`.
- Optional: set `RESEND_API_KEY` and `RESEND_FROM` (a verified sender) to email submissions to owners.
- Optional, later: if Ben buys `studiolo.page` himself, add the apex and `*.studiolo.page` to the project and set `NEXT_PUBLIC_ROOT_DOMAIN=studiolo.page`. The coder never buys or registers a domain.
- Check Deployment Protection on `studiolo`: production must not put a Vercel login wall in front of live sites (tenant subdomains, custom domains, `/s/<slug>`).

Every variable is documented in [docs/ENV.md](docs/ENV.md). `.env.local` is gitignored. Do not commit secrets, create a second Vercel or Supabase project, deploy from this scaffold, or register a domain.
