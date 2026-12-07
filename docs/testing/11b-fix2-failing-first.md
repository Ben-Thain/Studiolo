# 11b-fix2 failing-first (on `94a2a81`)

## Fix 1: skew e2e race

```
CI=1 npx playwright test tests/e2e/domains.spec.ts -g "skew reloads" --retries=0 --repeat-each=4 --workers=4
4 failed
Error: getByText('Add these records where you bought') not found
(navigated to .../settings/domain on Check step after reload)
```

## Fix 4: cron deadline (unit, before implementation)

Test `stops at deadline and returns partial: true` — not present on `94a2a81`; will fail on import/assertion when added before route supports timed stub.
