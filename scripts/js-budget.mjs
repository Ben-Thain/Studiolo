#!/usr/bin/env node
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const BASE = process.env.JS_BUDGET_BASE ?? "http://127.0.0.1:3000";
const MAX_DELTA = Number(process.env.JS_BUDGET_MAX_DELTA ?? 12 * 1024);

async function scriptBytes(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  const raw = Buffer.from(await res.arrayBuffer());
  return gzipSync(raw, { level: 9 }).length;
}

async function pageGzip(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  const html = await res.text();
  const srcs = [
    ...html.matchAll(
      /<script(?![^>]*\bnoModule\b)[^>]+src="(\/_next\/static\/[^"]+)"[^>]*>/gi,
    ),
  ].map((m) => m[1]);
  let total = 0;
  for (const src of new Set(srcs)) {
    total += await scriptBytes(src);
  }
  return total;
}

const home = await pageGzip("/");
const live = await pageGzip("/s/north-light");
const delta = live - home;
console.log(`home gzip js: ${home} B`);
console.log(`live gzip js: ${live} B`);
console.log(`delta: ${delta} B (max ${MAX_DELTA} B)`);
if (delta > MAX_DELTA) process.exit(1);
