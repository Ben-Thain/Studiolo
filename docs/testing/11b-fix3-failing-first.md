# 11b-fix3 failing-first (on `44ca2c3`)

## Fix 1 + 2: `-g cron --repeat-each=5 --workers=8`

```
CI=1 npx playwright test tests/e2e/domains.spec.ts -g cron --retries=0 --repeat-each=5 --workers=8
4 failed, 21 passed (3.1m)
```

Representative failures:

**610 — `addDomainToCheckStep` (Fix 2):** timeout clicking Continue (disabled) / later Check step never current when Connected.

**566 — wrong-dns expires:** Test timeout 180000ms (stuck on Check step wait in helper).

**610 / global expired (Fix 1):** audit r42: `expect((body.expired ?? 0) >= 1).toBe(false)` → Expected: false, Received: true at line 639 when parallel workers expire other domains.
