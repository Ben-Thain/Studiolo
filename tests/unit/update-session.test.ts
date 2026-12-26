import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getUser },
  })),
}));

vi.mock("@/lib/supabase/config", () => ({
  supabasePublicConfig: () => ({
    url: "https://example.supabase.co",
    anonKey: "anon",
  }),
}));

import { createServerClient } from "@supabase/ssr";
import {
  hasSupabaseAuthCookie,
  updateSession,
} from "@/lib/supabase/middleware";

describe("hasSupabaseAuthCookie", () => {
  it("matches Supabase auth token cookie names", () => {
    expect(
      hasSupabaseAuthCookie([{ name: "sb-project-auth-token" }]),
    ).toBe(true);
    expect(
      hasSupabaseAuthCookie([{ name: "sb-project-auth-token.0" }]),
    ).toBe(true);
    expect(hasSupabaseAuthCookie([{ name: "sb-project-auth-token-code" }])).toBe(
      false,
    );
    expect(hasSupabaseAuthCookie([{ name: "other" }])).toBe(false);
  });
});

describe("updateSession", () => {
  beforeEach(() => {
    getUser.mockReset();
    vi.mocked(createServerClient).mockClear();
  });

  it("skips getUser when no Supabase auth cookies are present", async () => {
    const request = new NextRequest("http://localhost/", {
      headers: { cookie: "foo=bar" },
    });
    const { user } = await updateSession(request);
    expect(user).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("refreshes the session when an auth cookie is present", async () => {
    getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
    });
    const request = new NextRequest("http://localhost/sites", {
      headers: { cookie: "sb-test-auth-token=abc" },
    });
    const { user } = await updateSession(request);
    expect(createServerClient).toHaveBeenCalled();
    expect(getUser).toHaveBeenCalledOnce();
    expect(user).toEqual({ id: "user-1" });
  });
});