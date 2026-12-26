# Studiolo launch checklist (prompt 16)

Concise pre-launch audit for Ben. Re-run the verification block at the bottom after material changes.

## Audit results

| Area | Result | Notes |
| --- | --- | --- |
| Security e2e | Pass (local) | `tests/e2e/16-qa-security.spec.ts`: cross-user 404 + PostgREST isolation, auth `next` open-redirect, cron 401, client bundle secret scan, trial-ended does not lock flows. |
| a11y | Pass (local suite) | axe covered in `auth.spec.ts`, `home.spec.ts`, `sites.spec.ts`, `ui-gallery.spec.ts`, and related specs (00–15); no new violations introduced in 16. |
| Payment / paywall UI | Pass | `rg -i 'paywall\|pricing\|checkout\|subscribe\|upgrade'` under `src/app` + `src/components` (excl. dev): **5 hits**, all false positives (`useSyncExternalStore` noop, editor `subscribe` helpers). No `£`/`€`/`$` + digit in product UI. User-pasted external payment links in Client Rooms are intentional (not Studiolo billing). |
| Bare `Studio` wordmark | Pass | No `Studio` product chrome in `src/app` / `src/components` (excl. dev). Fallback copy only: email/renderer use `"Studio"` when a site has no name; dev UI gallery labels are dev-only. Brand wordmark: **Studiolo**. |
| Vercel domain purchase | Pass | No `domains/buy` or `/registrar` in `src`. |
| Live credit | Pass | **Made with Studiolo** in `src/components/ui/credit.tsx` (live sites) and template preview; no remove/hide control in product UI (`publish-live.spec.ts` asserts presence). |
| RLS check SQL | Present | `supabase/checks/rls_and_constraints.sql` exercises RLS through migrations **0001–0017**, including `client_links`, `client_link_opens`, `client_room_messages`, `client_room_todos` (prompt naming: `client_link_events` / `client_link_messages` map to `client_link_opens` / `client_room_messages` in schema). **Run this file on production Supabase** before launch (not automated in CI here). |
| Production build | Pass | `npm run build` succeeds on Next 16 (Turbopack); route list matches app. |
| Client bundle secrets | Pass | After `npm run build`, no e2e/production-shaped secret **values** found in `.next/static/**/*.js` (see 16 e2e spec). |

### Public route JS (gzip estimate, shared shell + route chunks)

Next 16 build output does not print per-route First Load JS tables; estimates from `.next/build-manifest.json` + gzip of listed chunks (2026-12-26 local build):

| Route | Est. first load (gzip) |
| --- | --- |
| `/` (marketing) | ~289 kB |
| `/login`, `/signup` | ~289 kB |
| `/sites`, `/plan` (authenticated shell) | ~289 kB |
| Shared app shell (polyfill + root main) | ~164 kB |
| `.next/static` total (uncompressed) | ~3.4 MB |

Treat as a smoke gauge; confirm with Vercel Speed Insights / Lighthouse on Production after deploy.

## Known gaps

- **Wildcard subdomains**: `NEXT_PUBLIC_WILDCARD_READY=1` only after apex + `*.{root}` are on the Vercel project (`README.md` / `src/lib/addresses.ts`).
- **RLS SQL on hosted Supabase**: migrations applied, but `supabase/checks/rls_and_constraints.sql` must be executed manually against production and pass.
- **Optional apex**: Ben may buy and attach `studiolo.page` (or similar) himself; coders do not register domains.
- **Copy**: open product copy decisions unchanged (trial-ended messaging, plan page “paid plans aren’t available”).

## Ben launch checklist (one line each)

1. **Vercel project `studiolo` linked** — repo connected; Production env vars per `docs/ENV.md` (Supabase marketplace sync, `CRON_SECRET`, `SITE_GATE_SECRET`, `IP_HASH_SALT`, Vercel domain API vars, optional Resend).
2. **Supabase** — migrations 0001–0017 applied on the hosted project; run `supabase/checks/rls_and_constraints.sql` and confirm success.
3. **Auth** — Google OAuth + redirect URLs (local + production); magic-link domains verified on Resend if used.
4. **Deployment protection** — Production must not wall live tenant sites (`/s/*`, custom domains, subdomains) behind Vercel login.
5. **Crons** — Vercel cron hits `/api/cron/domains`, `/api/cron/purge-sites`, `/api/cron/cleanup` with `Authorization: Bearer $CRON_SECRET`.
6. **Optional Resend** — `RESEND_API_KEY` + verified `RESEND_FROM` for owner submission emails.
7. **Optional domain** — purchase/configure apex + wildcard; set `NEXT_PUBLIC_ROOT_DOMAIN`; then set `NEXT_PUBLIC_WILDCARD_READY=1`.
8. **Smoke** — sign up, create site, publish, custom domain dry-run path, client room link; confirm **Made with Studiolo** on live site.

## Verification (developer)

One cold pass before merge:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright test tests/e2e/16-qa-security.spec.ts --workers=1
```