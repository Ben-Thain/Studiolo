// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SiteMobileTabBar } from "@/components/sites/site-mobile-tab-bar";

afterEach(() => {
  cleanup();
});

describe("SiteMobileTabBar", () => {
  it("renders four companion tabs with preview linking to site root", () => {
    const siteId = "5a000000-0000-4000-8000-000000000011";
    render(
      <SiteMobileTabBar
        siteId={siteId}
        active="clients"
        unreadEnquiries={0}
      />,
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
  });
});