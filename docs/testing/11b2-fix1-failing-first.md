# 11b2-fix1 failing-first (on `d2b014e`)

## Guard: no `public/favicon.ico`

```
npx vitest run tests/unit/brand-metadata-guard.test.ts -t "root public favicon"
FAIL: expect(existsSync("public/favicon.ico")).toBe(false) — received true
```

## Tenant host `/favicon.ico`

```
curl -H 'Host: north-light.127.0.0.1:3000' http://127.0.0.1:3000/favicon.ico
200 image/x-icon  (1856 bytes; Studiolo arch from public/favicon.ico)
```

## E2e (after test added, before fix)

`tenant host does not serve Studiolo favicon at /favicon.ico` — fails with 200 `image/x-icon`.
