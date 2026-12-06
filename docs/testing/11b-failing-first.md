# 11b failing-first evidence

## Baseline `b4a98b78320af6b529a09049ffb7c6dd4783e82f`

New 11b unit specs are absent on the baseline:

```
> vitest run tests/unit/domain-check-polling.test.ts tests/unit/process-detachments.test.ts tests/unit/check.test.ts

No test files found, exiting with code 1

filter: tests/unit/domain-check-polling.test.ts, tests/unit/process-detachments.test.ts, tests/unit/check.test.ts
```

## L2 — polling schedule (mutation)

Guarded line in `src/lib/domains/check-polling.ts`: third delay must stay `30_000`.

Mutation: `30_000` → `5_000`. Test output:

```
 FAIL  tests/unit/domain-check-polling.test.ts
AssertionError: expected [ 10000, 20000, 5000 ] to deeply equal [ 10000, 20000, 30000 ]

- Expected
+ Received

  [
    10000,
    20000,
-   30000,
+   5000,
  ]

 ❯ tests/unit/domain-check-polling.test.ts:11:32
```

## L3 — detach queue (mutation)

Guarded line in `src/lib/domains/detach.ts`: `if (result.ok)` marks detachments `done`.

Mutation: `if (result.ok)` → `if (false && result.ok)`. Test output:

```
 FAIL  tests/unit/process-detachments.test.ts
AssertionError: expected { processed: 1, done: 0 } to deeply equal { processed: 1, done: 1 }
```

## L2 — check engine connect path (mutation)

Guarded condition in `src/lib/domains/check.ts`: `if (verified && !misconfigured)` for connected.

Mutation: `if (verified && !misconfigured)` → `if (false && !misconfigured)`. Test output:

```
 FAIL  tests/unit/check.test.ts
AssertionError: expected { ok: true, status: 'pending' } to deeply equal { ok: true, status: 'connected' }

 ❯ tests/unit/check.test.ts:77:20
     expect(result).toEqual({ ok: true, status: "connected" });
```
