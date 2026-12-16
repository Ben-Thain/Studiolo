# Cache smoke (Vercel preview)

Run after deploying a preview that includes publish and live-site cache changes.

1. Pick a public live URL (for example `https://<preview>/s/<slug>`).
2. Live HTML is deliberately **not** CDN-cached (`Cache-Control: private, no-cache, no-store`). Each page view renders at the origin. Do **not** expect `x-vercel-cache: HIT` on `/s/<slug>` HTML.
3. Instead, `curl -sI` twice on a versioned icon (`/s/<slug>/icon?v=<publishId>`) and once on an image variant (`/api/assets/<publishId>/<assetId>?w=640&q=75`). The **second** request for each should include `x-vercel-cache: HIT`.
4. Turn the site password on in Settings.
5. `curl -s <url>` once. The body should be the password gate, not the published page HTML.
6. Turn the password off, unpublish the site, then `curl -s <url>` once. The response should be a 404 with the no-site or missing-site copy.
7. Repeat publish, then `curl -sI <image-url>` for a live image after password-on, unpublish, and delete. Each should be `403` or `404` with `Cache-Control: private, no-store`, never `200` from a stale optimizer or CDN entry.
8. **Known (harmless):** `curl -H "RSC: 1" -H "host: <custom>" https://<app>/about` may 307 to `/s/<slug>/about?studioloTenant=1&_rsc` because Next handles that before middleware sees `RSC`. Real browsers do not hit this; client navigations on custom hosts use `_rsc` flights without that redirect.
9. **Client links** (`/s/<slug>/c/<token>` or `/c/<token>` on a custom host): `curl -sI` twice. Expect `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow, noarchive`, `Referrer-Policy: no-referrer`, and **no** `x-vercel-cache: HIT` on either request. These pages are untagged and never ISR-cached.
