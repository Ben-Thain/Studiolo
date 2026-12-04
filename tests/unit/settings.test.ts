import { describe, expect, it } from "vitest";
import { passwordIssue, settingsIssue } from "@/lib/sites/settings";

describe("settings fields", () => {
  it("accepts a name and sharing text inside the limits", () => {
    expect(
      settingsIssue({
        name: "Riverton House",
        seoTitle: "x".repeat(70),
        seoDescription: "y".repeat(200),
      }),
    ).toBeNull();
  });

  it("rejects an empty name and text past the limits", () => {
    expect(
      settingsIssue({ name: "  ", seoTitle: "", seoDescription: "" })?.field,
    ).toBe("name");
    expect(
      settingsIssue({
        name: "Ok",
        seoTitle: "x".repeat(71),
        seoDescription: "",
      })?.field,
    ).toBe("seoTitle");
    expect(
      settingsIssue({
        name: "Ok",
        seoTitle: "",
        seoDescription: "y".repeat(201),
      })?.field,
    ).toBe("seoDescription");
  });

  it("accepts a password of 8 to 72 characters", () => {
    expect(passwordIssue("short")).toBeTruthy();
    expect(passwordIssue("a".repeat(8))).toBeNull();
    expect(passwordIssue("a".repeat(72))).toBeNull();
    expect(passwordIssue("a".repeat(73))).toBeTruthy();
  });
});
