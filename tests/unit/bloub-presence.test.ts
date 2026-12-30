import { describe, expect, it } from "vitest";
import { resolveBloubPresence } from "@/lib/agent/bloub-presence";

describe("resolveBloubPresence", () => {
  it("prioritises celebration after a successful mutation", () => {
    expect(
      resolveBloubPresence({
        sending: true,
        happy: true,
        unreadHint: false,
        chatOpen: false,
        composerFocused: false,
        composerTyping: false,
        sheetPop: false,
      }).state,
    ).toBe("wink");
  });

  it("shows attentive listening while the composer is focused", () => {
    const presence = resolveBloubPresence({
      sending: false,
      happy: false,
      unreadHint: false,
      chatOpen: true,
      composerFocused: true,
      composerTyping: false,
      sheetPop: false,
    });
    expect(presence.state).toBe("wide");
    expect(presence.expression).toBe("attentive");
  });

  it("shows thinking while a reply streams", () => {
    expect(
      resolveBloubPresence({
        sending: true,
        happy: false,
        unreadHint: false,
        chatOpen: false,
        composerFocused: false,
        composerTyping: false,
        sheetPop: false,
      }).state,
    ).toBe("thinking");
  });

  it("defers unread notify while the chat sheet is open", () => {
    expect(
      resolveBloubPresence({
        sending: false,
        happy: false,
        unreadHint: true,
        chatOpen: true,
        composerFocused: true,
        composerTyping: true,
        sheetPop: false,
      }),
    ).toEqual({ state: "alert", expression: "attentive" });
  });
});