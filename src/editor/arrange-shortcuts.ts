export type ArrangeTarget = "front" | "back" | "forward" | "backward";

/** Keyboard codes for arrange (macOS Option changes event.key, not code). */
export function arrangeFromCode(
  code: string,
  altKey: boolean,
): ArrangeTarget | null {
  if (code === "BracketRight") return altKey ? "front" : "forward";
  if (code === "BracketLeft") return altKey ? "back" : "backward";
  return null;
}
