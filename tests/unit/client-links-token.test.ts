import { describe, expect, it } from "vitest";
import {
  isClientLinkToken,
  newClientLinkToken,
} from "@/lib/client-links/token";

describe("client link token", () => {
  it("generates 16-char base32 tokens", () => {
    const token = newClientLinkToken();
    expect(token).toHaveLength(16);
    expect(isClientLinkToken(token)).toBe(true);
  });
});
