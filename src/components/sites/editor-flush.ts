"use client";

let flushPending: (() => Promise<void>) | null = null;

export function registerEditorFlush(fn: (() => Promise<void>) | null): void {
  flushPending = fn;
}

export async function flushEditorSave(): Promise<void> {
  if (!flushPending) return;
  await flushPending();
}
