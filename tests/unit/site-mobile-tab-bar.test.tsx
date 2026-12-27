// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentProvider } from "@/components/agent/agent-provider";
import { SiteMobileTabBar } from "@/components/sites/site-mobile-tab-bar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/sites/5a000000-0000-4000-8000-000000000011/clients",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SiteMobileTabBar", () => {
  it("renders four companion tabs with preview linking to site root", () => {
    const siteId = "5a000000-0000-4000-8000-000000000011";
    render(
      <AgentProvider>
        <SiteMobileTabBar
          siteId={siteId}
          active="clients"
          unreadEnquiries={0}
        />
      </AgentProvider>,
    );
    expect(screen.getByRole("link", { name: "Clients" }).getAttribute("href")).toBe(
      `/sites/${siteId}/clients`,
    );
    expect(screen.getByRole("link", { name: "Preview" }).getAttribute("href")).toBe(
      `/sites/${siteId}`,
    );
    expect(screen.getByRole("link", { name: "Stats" }).getAttribute("href")).toBe(
      `/sites/${siteId}/stats`,
    );
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe(
      `/sites/${siteId}/settings`,
    );
    expect(screen.queryByRole("link", { name: "Editor" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Pages" })).toBeNull();
    expect(screen.getByRole("button", { name: "Ask Bloub" })).toBeTruthy();
  });
});
