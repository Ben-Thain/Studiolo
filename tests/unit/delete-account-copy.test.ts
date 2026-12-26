import { describe, expect, it } from "vitest";
import {
  deleteAccountBlockLead,
  deleteAccountDialogLead,
  deleteAccountDomainClause,
} from "@/lib/home/delete-account-copy";

describe("delete account copy", () => {
  it.each([
    [0, "Removes your account"],
    [1, "Removes your site"],
    [3, "Removes all three sites"],
    [12, "Removes all 12 sites"],
  ])("block lead n=%i", (n, snippet) => {
    expect(deleteAccountBlockLead(n)).toContain(snippet);
    expect(deleteAccountBlockLead(n)).toContain("This can't be undone.");
  });

  it.each([
    [0, { count: 0, hostname: null }, "This deletes your account"],
    [
      1,
      { count: 0, hostname: null },
      "This deletes your site with its pages, images and submissions",
    ],
    [
      3,
      { count: 2, hostname: null },
      "This deletes all three sites with their pages, images and submissions, and disconnects 2 custom domains",
    ],
    [
      12,
      { count: 0, hostname: null },
      "This deletes all 12 sites with their pages, images and submissions",
    ],
  ])("dialog lead n=%i domains=%o", (n, domains, snippet) => {
    expect(deleteAccountDialogLead(n, domains)).toContain(snippet);
    expect(deleteAccountDialogLead(n, domains)).toContain(
      "Unlike deleting a site, this can't be undone.",
    );
  });

  it.each([
    [{ count: 0, hostname: null }, ""],
    [{ count: 1, hostname: "north.example.com" }, ", and disconnects north.example.com"],
    [{ count: 2, hostname: null }, ", and disconnects 2 custom domains"],
  ])("domain clause %o", (summary, clause) => {
    expect(deleteAccountDomainClause(summary)).toBe(clause);
  });
});