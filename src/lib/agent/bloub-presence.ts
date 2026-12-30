import type { ExpressionId, StateId } from "@meowsora/bloub";

export type BloubPresenceInput = {
  sending: boolean;
  happy: boolean;
  unreadHint: boolean;
  chatOpen: boolean;
  composerFocused: boolean;
  composerTyping: boolean;
  sheetPop: boolean;
};

export type BloubPresence = {
  state: StateId;
  expression: ExpressionId;
};

/** Maps Studiolo UI signals to Bloub animation state and face expression. */
export function resolveBloubPresence(input: BloubPresenceInput): BloubPresence {
  if (input.happy) {
    return { state: "wink", expression: "happy" };
  }
  if (input.sending) {
    return { state: "thinking", expression: "curious" };
  }
  if (input.sheetPop) {
    return { state: "play", expression: "excited" };
  }
  if (input.composerFocused && input.composerTyping) {
    return { state: "alert", expression: "attentive" };
  }
  if (input.composerFocused) {
    return { state: "wide", expression: "attentive" };
  }
  if (input.unreadHint && !input.chatOpen) {
    return { state: "notify", expression: "attentive" };
  }
  return { state: "idle", expression: "neutral" };
}