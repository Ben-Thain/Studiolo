# 11b-fix1 failing-first evidence (on `1e2e4c1`)

## Fix 1: NOT_FOUND / pending when DNS empty

```
FAIL  tests/unit/check-status.test.ts > runDomainCheck status when DNS is empty > stays pending with no wrongRecords when verified misconfigured and DNS is DNS_NONE
AssertionError: expected { ok: true, status: 'error', …(3) } to deeply equal { ok: true, status: 'pending', …(1) }
+   "errorCode": "wrong_records",
+   "status": "error",
+   "wrongRecords": [{ "found": "None", "name": "www", ... }]

FAIL  ... > stays pending for unverified TXT when resolver returns DNS_NONE
AssertionError: expected 'error' to be 'pending'

FAIL  ... > errors with only the A row when apex is wrong and CNAME is DNS_NONE
AssertionError: expected [ Array(2) ] to deeply equal [ { type: 'A', ... } ]
+   { "found": "None", "name": "www", "type": "CNAME" },
```