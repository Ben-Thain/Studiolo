import { describe, expect, it, vi } from "vitest";

const detachDomain = vi.fn().mockResolvedValue(["example.com"]);

vi.mock("@/lib/domains/detach", () => ({
  detachDomain,
}));

describe("detachSiteDomain", () => {
  it("delegates to detachDomain", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { detachSiteDomain } = await import("@/lib/sites/hooks");
    await detachSiteDomain("site-1", {
      hostname: "example.com",
      alias_hostname: "www.example.com",
    });
    expect(detachDomain).toHaveBeenCalledWith("site-1", "removed");
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
