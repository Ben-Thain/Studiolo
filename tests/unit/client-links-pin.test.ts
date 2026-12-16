import { describe, expect, it } from "vitest";
import { listProjects } from "@/lib/client-links/projects";
import { applyPinnedProject } from "@/lib/client-links/pin";
import { stillPublishSnapshot } from "../helpers/still-publish-snapshot";

function imageRow(
  snapshot: ReturnType<typeof stillPublishSnapshot>,
  elementId: string,
) {
  const home = snapshot.pages.find((p) => p.isHome)!;
  return (
    home.elements.find((el) => el.id === elementId)?.desktop?.row ?? Infinity
  );
}

describe("applyPinnedProject (Still snapshot)", () => {
  it("moves the pinned band above other images on the home page", () => {
    const snapshot = stillPublishSnapshot();
    const projects = listProjects(snapshot);
    expect(projects.length).toBeGreaterThan(1);
    const topRow = Math.min(...projects.map((p) => imageRow(snapshot, p.id)));
    const target = [...projects].sort(
      (a, b) => imageRow(snapshot, b.id) - imageRow(snapshot, a.id),
    )[0]!;
    expect(imageRow(snapshot, target.id)).toBeGreaterThan(topRow);
    const pinned = applyPinnedProject(snapshot, target.id);
    const pinnedRow = imageRow(pinned, target.id);
    expect(pinnedRow).toBeLessThan(imageRow(snapshot, target.id));
    expect(pinnedRow).toBeLessThanOrEqual(topRow);
  });

  it("mutation: unknown element id is a no-op", () => {
    const snapshot = stillPublishSnapshot();
    expect(applyPinnedProject(snapshot, "not-an-element")).toEqual(snapshot);
  });
});
