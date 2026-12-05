/** Draft revision stored on a publish snapshot, if this publish recorded one. */
export function snapshotDraftRevision(snapshot: unknown): number | null {
  if (!snapshot || typeof snapshot !== "object") return null;
  const value = (snapshot as { draftRevision?: unknown }).draftRevision;
  return typeof value === "number" ? value : null;
}

/**
 * Skip a publish only when the live snapshot was just built from this same
 * draft. A changed draft always publishes, however soon.
 */
export function shouldSkipSameDraft(input: {
  liveCreatedAt: string | null;
  liveDraftRevision: number | null;
  draftRevision: number;
  now?: number;
}): boolean {
  if (input.liveCreatedAt == null || input.liveDraftRevision == null) {
    return false;
  }
  if (input.liveDraftRevision !== input.draftRevision) return false;
  const age =
    (input.now ?? Date.now()) - new Date(input.liveCreatedAt).getTime();
  return age >= 0 && age < 2000;
}
