# Cache smoke (Vercel preview)

Run after deploying a preview that includes publish and live-site cache changes.

1. Pick a public live URL (for example `https://<preview>/s/<slug>`).
2. `curl -sI <url>` twice. The second response should include `x-vercel-cache: HIT`.
3. Turn the site password on in Settings.
4. `curl -s <url>` once. The body should be the password gate, not the published page HTML.
5. Turn the password off, unpublish the site, then `curl -s <url>` once. The response should be a 404 with the no-site or missing-site copy.
6. Repeat publish, then `curl -sI <image-url>` for a live image after password-on, unpublish, and delete. Each should be `403` or `404` with `Cache-Control: private, no-store`, never `200` from a stale optimizer or CDN entry.
