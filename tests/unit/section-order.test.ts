import { describe, expect, it } from "vitest";
import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorDoc, EditorSection } from "@/editor/types";

function section(
  id: string,
  name: string,
  pageId: string | null,
  sortOrder: number,
): EditorSection {
  return { id, name, pageId, sortOrder };
}

describe("orderedSectionsForPage", () => {
  it("lists a site-wide Header before a page section when both share sort order", () => {
    const pageId = "page-a";
    const doc: EditorDoc = {
      siteId: "site",
      revision: 1,
      pages: [
        {
          id: pageId,
          title: "Work",
          slug: "work",
          sortOrder: 0,
          inNav: true,
          isHome: true,
        },
      ],
      sections: [
        section("intro", "Intro", pageId, 0),
        section("header", "Header", null, 0),
        section("work", "Work", pageId, 1),
      ],
      elements: [],
      layouts: [],
      assets: {},
    };
    const forward = orderedSectionsForPage(doc, pageId);
    expect(forward.map((item) => item.name)).toEqual([
      "Header",
      "Intro",
      "Work",
    ]);
    const reversed: EditorDoc = {
      ...doc,
      sections: [...doc.sections].reverse(),
    };
    const backward = orderedSectionsForPage(reversed, pageId);
    expect(backward.map((item) => item.name)).toEqual([
      "Header",
      "Intro",
      "Work",
    ]);
  });
});
