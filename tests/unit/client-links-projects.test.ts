import { describe, expect, it } from "vitest";
import { listProjects } from "@/lib/client-links/projects";
import { stillPublishSnapshot } from "../helpers/still-publish-snapshot";

describe("listProjects (Still snapshot)", () => {
  it("returns home-page image bands with caption labels", () => {
    const snapshot = stillPublishSnapshot();
    const projects = listProjects(snapshot);
    expect(projects.length).toBeGreaterThanOrEqual(2);
    expect(projects.every((p) => p.id && p.label.length > 0)).toBe(true);
    const labels = projects.map((p) => p.label);
    expect(labels.some((l) => /still/i.test(l))).toBe(true);
  });

  it("mutation: empty home images yields no projects", () => {
    const snapshot = stillPublishSnapshot();
    const stripped = {
      ...snapshot,
      pages: snapshot.pages.map((page) =>
        page.isHome
          ? {
              ...page,
              elements: page.elements.filter((el) => el.type !== "image"),
            }
          : page,
      ),
    };
    expect(listProjects(stripped)).toEqual([]);
    expect(listProjects(snapshot).length).toBeGreaterThan(0);
  });
});
