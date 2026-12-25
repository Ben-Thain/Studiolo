#!/usr/bin/env node
/**
 * 12b: only the Editor should use solid-black Publish (tone primary).
 * Fails if site-shell stops passing outlined tone off-editor.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shell = readFileSync(
  join(root, "src/components/sites/site-shell.tsx"),
  "utf8",
);

const checks = [
  {
    name: "publishTone uses editor-only primary",
    ok: /publishTone = area === "editor" \? "primary" : "outlined"/.test(shell),
  },
  {
    name: "PublishControl receives tone prop",
    ok: /tone={publishTone}/.test(shell),
  },
];

let failed = false;
for (const check of checks) {
  console.log(check.ok ? "ok:" : "fail:", check.name);
  if (!check.ok) failed = true;
}
if (failed) process.exit(1);
