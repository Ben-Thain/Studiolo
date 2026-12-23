import type { SiteSnapshot } from "@/lib/publish/types";

export function pageHasFormElement(
  snapshot: SiteSnapshot,
  pageId: string,
): boolean {
  const page = snapshot.pages.find((p) => p.id === pageId);
  if (!page) return false;
  return page.elements.some((el) => el.type === "form");
}
