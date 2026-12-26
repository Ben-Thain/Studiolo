import type { EditorDoc } from "@/editor/types";

/** In-page asset id → short alias for the model (`img1`, …). */
export function buildDocAssetAliases(
  doc: EditorDoc,
  pageId: string,
): Map<string, string> {
  const onPage = new Set(
    doc.elements
      .filter(
        (e) =>
          (e.pageId === null || e.pageId === pageId) &&
          e.type === "image" &&
          typeof e.content.assetId === "string",
      )
      .map((e) => e.content.assetId as string),
  );
  const aliases = new Map<string, string>();
  let n = 1;
  for (const id of [...onPage].sort()) {
    aliases.set(id, `img${n}`);
    n += 1;
  }
  return aliases;
}

export function attachmentAlias(index: number): string {
  return `att${index + 1}`;
}

export function resolveAssetAlias(
  alias: string,
  docAliases: Map<string, string>,
  attachmentIds: Map<string, string>,
): string | null {
  if (attachmentIds.has(alias)) return attachmentIds.get(alias) ?? null;
  for (const [assetId, short] of docAliases.entries()) {
    if (short === alias) return assetId;
  }
  if (alias.startsWith("img")) {
    for (const [assetId, short] of docAliases.entries()) {
      if (short === alias) return assetId;
    }
  }
  return null;
}
