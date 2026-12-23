import { describe, expect, it } from "vitest";
import { holdLineFor } from "@/lib/client-links/hold";

describe("holdLineFor", () => {
  it("shows until the hold date inclusive in UTC", () => {
    const line = holdLineFor(
      { hold_text: "Holding for you", hold_until: "2027-03-19" },
      "2027-03-19",
    );
    expect(line).toMatch(/until Fri 19 Mar\./);
  });

  it("hides after the hold date", () => {
    expect(
      holdLineFor(
        { hold_text: "Holding for you", hold_until: "2027-03-19" },
        "2027-03-20",
      ),
    ).toBeNull();
  });
});
