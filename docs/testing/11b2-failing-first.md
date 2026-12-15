# 11b2 failing-first (start SHA `48986e936bc51fef0d993cf357400c15b0af6398`)

## Credit mark (before Step 2)

```
npx vitest run tests/unit/brand-mark.test.tsx -t "StudioloCredit"
FAIL: querySelector('svg[aria-hidden="true"]') is null
```

(Run with only the `StudioloCredit` assertion added on the start SHA; no `BrandMark` in `src/components/ui/credit.tsx`.)

## Ad-hoc logo guard (before Step 2)

```
npx vitest run tests/unit/brand-metadata-guard.test.ts -t "ad-hoc"
FAIL: src/components/auth/wordmark.tsx matched />\s*Studiolo\s*</
```
