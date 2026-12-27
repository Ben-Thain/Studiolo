import { afterEach, describe, expect, it, vi } from "vitest";
import { shareOrCopyUrl } from "@/lib/share";

describe("shareOrCopyUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses navigator.share when available", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });

    const result = await shareOrCopyUrl({
      title: "Studio",
      url: "https://example.com",
    });

    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "Studio",
      url: "https://example.com",
    });
  });

  it("ignores AbortError from share and does not copy", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError"));
    vi.stubGlobal("navigator", { share });

    const result = await shareOrCopyUrl({
      title: "Studio",
      url: "https://example.com",
    });

    expect(result).toBe("aborted");
  });

  it("falls back to clipboard copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", {
      share: undefined,
      clipboard: { writeText },
    });

    const result = await shareOrCopyUrl({
      title: "Studio",
      url: "https://example.com/x",
    });

    expect(result).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://example.com/x");
  });
});