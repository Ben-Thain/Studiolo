# 12d — inbound email for client rooms (Resend)

Studiolo receives client replies through **Resend Inbound** on a dedicated reply subdomain (default `reply.studiolo.page`). Outbound room email already uses your existing **Resend** API key.

## What you need

1. **DNS (MX)** on the reply subdomain so Resend can receive mail.
2. **Resend Inbound** configured to POST to Studiolo’s webhook.
3. **Environment variables** on Vercel Production (names only):
   - `INBOUND_WEBHOOK_SECRET` — signing secret from Resend (Svix format, usually starts with `whsec_`).
   - `REPLY_DOMAIN` (optional) — defaults to `reply.studiolo.page` if unset.
   - Existing `RESEND_API_KEY` and `RESEND_FROM` for sending.

## Steps (no terminal required)

### 1. Reply subdomain in Resend

In the Resend dashboard, add the domain you want for replies (for example `reply.studiolo.page`) and note the **MX records** Resend shows. Add those MX records in your DNS provider for that subdomain only. Wait until Resend marks the domain as verified for receiving.

### 2. Inbound webhook

In Resend, open **Inbound** (or Webhooks → Inbound) and create a route that delivers to:

`https://studiolo-five.vercel.app/api/inbound/rooms`

Copy the **webhook signing secret** into Vercel Production as `INBOUND_WEBHOOK_SECRET`.

### 3. Sending alignment

Room emails use `Reply-To: {client-slug}-{reply-code}@REPLY_DOMAIN`. Clients reply to that address; Resend delivers the message to the webhook above. Outbound `From` uses your verified `RESEND_FROM` domain with display name `{site name} via Studiolo`.

### 4. After deploy

- Unsigned `POST /api/inbound/rooms` should return **401**.
- A signed test event from Resend should return **200** (unknown recipients are ignored with 200).

If inbound is not configured yet, messages still work **inside Studiolo** and via the **client room page**; only email capture and some send paths are limited until DNS and the webhook are live.
