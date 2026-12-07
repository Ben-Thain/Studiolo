import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
  });
});

describe("readSavedDomainInput", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function loadClient() {
    return import("@/lib/domains/domain-action-client");
  }

  it("returns the value once across StrictMode mount cleanup remount", async () => {
    const {
      commitSavedDomainInput,
      domainInputStorageKey,
      readSavedDomainInput,
    } = await loadClient();
    const siteId = "site-strict";
    sessionStorage.setItem(domainInputStorageKey(siteId), "skew.example.com");
    expect(readSavedDomainInput(siteId)).toBe("skew.example.com");
    expect(readSavedDomainInput(siteId)).toBe("skew.example.com");
    commitSavedDomainInput(siteId);
    expect(readSavedDomainInput(siteId)).toBeNull();
  });
});
