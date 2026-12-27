import {
  BLOUB_DEFAULT_COLOR,
  BLOUB_DEFAULT_SHAPE,
  BLOUB_SHAPES,
  BLOUB_STORAGE_KEY,
} from "./copy";

export type BloubShape = (typeof BLOUB_SHAPES)[number];

export type BloubPrefs = {
  color: string;
  shape: BloubShape;
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function normalizeBloubPrefs(input: {
  color?: unknown;
  shape?: unknown;
}): BloubPrefs {
  const color =
    typeof input.color === "string" && HEX.test(input.color)
      ? input.color.toUpperCase()
      : BLOUB_DEFAULT_COLOR;
  const shape = BLOUB_SHAPES.includes(input.shape as BloubShape)
    ? (input.shape as BloubShape)
    : BLOUB_DEFAULT_SHAPE;
  return { color, shape };
}

export function readBloubPrefsFromStorage(): BloubPrefs {
  if (typeof window === "undefined") {
    return { color: BLOUB_DEFAULT_COLOR, shape: BLOUB_DEFAULT_SHAPE };
  }
  try {
    const raw = window.localStorage.getItem(BLOUB_STORAGE_KEY);
    if (!raw) {
      return { color: BLOUB_DEFAULT_COLOR, shape: BLOUB_DEFAULT_SHAPE };
    }
    return normalizeBloubPrefs(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return { color: BLOUB_DEFAULT_COLOR, shape: BLOUB_DEFAULT_SHAPE };
  }
}

const listeners = new Set<() => void>();
let cachedRaw = "";
let cachedPrefs: BloubPrefs = {
  color: BLOUB_DEFAULT_COLOR,
  shape: BLOUB_DEFAULT_SHAPE,
};

function emitPrefs() {
  for (const listener of listeners) listener();
}

export function subscribeBloubPrefs(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", listener);
    }
  };
}

export function getBloubPrefsSnapshot(): BloubPrefs {
  if (typeof window === "undefined") {
    return { color: BLOUB_DEFAULT_COLOR, shape: BLOUB_DEFAULT_SHAPE };
  }
  const raw = window.localStorage.getItem(BLOUB_STORAGE_KEY) ?? "";
  if (raw === cachedRaw) return cachedPrefs;
  cachedRaw = raw;
  cachedPrefs = readBloubPrefsFromStorage();
  return cachedPrefs;
}

const SERVER_PREFS: BloubPrefs = {
  color: BLOUB_DEFAULT_COLOR,
  shape: BLOUB_DEFAULT_SHAPE,
};

export function getBloubPrefsServerSnapshot(): BloubPrefs {
  return SERVER_PREFS;
}

export function writeBloubPrefsToStorage(prefs: BloubPrefs) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(prefs);
  window.localStorage.setItem(BLOUB_STORAGE_KEY, raw);
  cachedRaw = raw;
  cachedPrefs = prefs;
  emitPrefs();
}

const TESTING_KEY = "studiolo:ask-testing-override";
const testingListeners = new Set<() => void>();

export function subscribeTestingOverride(listener: () => void) {
  testingListeners.add(listener);
  return () => {
    testingListeners.delete(listener);
  };
}

export function getTestingOverrideSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.sessionStorage.getItem(TESTING_KEY) === "1";
}

export function writeTestingOverride() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(TESTING_KEY, "1");
  for (const listener of testingListeners) listener();
}
