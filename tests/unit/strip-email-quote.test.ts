import { describe, expect, it } from "vitest";
import { stripEmailQuote } from "@/lib/client-rooms/strip-email-quote";

describe("stripEmailQuote", () => {
  it("strips Gmail-style On … wrote", () => {
    const input = `Thanks, looks good.

On Sat, Dec 26, 2025 at 10:00 AM Studio <hello@studiolo.test> wrote:
> Previous message`;
    expect(stripEmailQuote(input)).toBe("Thanks, looks good.");
  });

  it("strips Apple Mail quote lines", () => {
    const input = `Love it.

> On 26 Dec 2025, at 09:00, Studio wrote:
>
> Old body`;
    expect(stripEmailQuote(input)).toBe("Love it.");
  });

  it("strips Outlook original message", () => {
    const input = `Please tweak the logo.

-----Original Message-----
From: Studio`;
    expect(stripEmailQuote(input)).toBe("Please tweak the logo.");
  });

  it("strips Outlook web divider", () => {
    const input = `OK.

________________________________
From: Someone`;
    expect(stripEmailQuote(input)).toBe("OK.");
  });

  it("strips French Le … a écrit", () => {
    const input = `Merci.

Le 26 déc. 2025 à 10:00, Studio a écrit :
Ancien`;
    expect(stripEmailQuote(input)).toBe("Merci.");
  });

  it("strips German Am … schrieb", () => {
    const input = `Danke.

Am 26.12.2025 um 10:00 schrieb Studio:
Alt`;
    expect(stripEmailQuote(input)).toBe("Danke.");
  });

  it("strips signature delimiter", () => {
    const input = `Short reply.

--
Sent from my iPhone`;
    expect(stripEmailQuote(input)).toBe("Short reply.");
  });

  it("keeps trimmed original when quote removal empties body", () => {
    const input = `> quoted only`;
    expect(stripEmailQuote(input)).toBe("> quoted only");
  });
});
