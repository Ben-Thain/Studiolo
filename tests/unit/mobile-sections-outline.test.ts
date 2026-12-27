import { describe, expect, it } from "vitest";
import { rivertonHomeDoc, RIVERTON_HOME } from "../fixtures/riverton-home";
import { orderedSectionsForPage } from "@/editor/section-order";
import {
  nextSectionSortOrder,
  sectionNeighborSortOrder,
  sectionOutlineLabel,
} from "@/lib/editor/mobile-sections-outline";

describe("mobile sections outline", () => {
  it("prefers heading copy for section rows", () => {
    const sections = orderedSectionsForPage(rivertonHomeDoc, RIVERTON_HOME);
    const hero = sections[0]!;
    const label = sectionOutlineLabel(rivertonHomeDoc, hero);
    expect(label.length).toBeGreaterThan(0);
    expect(label).not.toBe("Section");
  });

  it("returns neighbor sort orders for up and down", () => {
    const sections = orderedSectionsForPage(rivertonHomeDoc, RIVERTON_HOME);
    const middle = sections[1]!;
    const up = sectionNeighborSortOrder(
      rivertonHomeDoc,
      RIVERTON_HOME,
      middle.id,
      -1,
    );
    const down = sectionNeighborSortOrder(
      rivertonHomeDoc,
      RIVERTON_HOME,
      middle.id,
      1,
    );
    expect(up).not.toBeNull();
    expect(down).not.toBeNull();
    expect(up).not.toBe(down);
    expect(
      sectionNeighborSortOrder(
        rivertonHomeDoc,
        RIVERTON_HOME,
        sections[0]!.id,
        -1,
      ),
    ).toBeNull();
  });

  it("allocates sort order after the last section", () => {
    const order = nextSectionSortOrder(rivertonHomeDoc, RIVERTON_HOME);
    const last = orderedSectionsForPage(rivertonHomeDoc, RIVERTON_HOME).at(-1)!;
    expect(order).toBeGreaterThan(last.sortOrder);
  });
});