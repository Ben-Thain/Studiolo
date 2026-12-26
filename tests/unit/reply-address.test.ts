import { describe, expect, it } from "vitest";
import {
  replyCodeFromRecipient,
  roomReplyAddress,
} from "@/lib/client-rooms/reply-address";

describe("reply address", () => {
  it("builds room address from name and code", () => {
    process.env.REPLY_DOMAIN = "reply.studiolo.page";
    expect(roomReplyAddress("Linden Ceramics", "4k7abcdef")).toBe(
      "linden-ceramics-4k7abcdef@reply.studiolo.page",
    );
  });

  it("parses reply_code from recipient", () => {
    expect(
      replyCodeFromRecipient("linden-ceramics-4k7abcdef@reply.studiolo.page"),
    ).toBe("4k7abcdef");
    expect(replyCodeFromRecipient("bad@example.com")).toBe(null);
  });
});
