/**
 * Undo / redo through inverse DraftChanges patches (prompt 05, cap 50).
 */

import { applyInverse, mergeChanges, snapshotDoc, upsertChanges } from "./changes";
import { applyDraftToDoc } from "./doc";
import type { DraftChanges } from "./schema";
import type { EditorDoc } from "./types";

export const HISTORY_CAP = 50;

export type HistoryEntry = {
  inverse: DraftChanges;
};

export type HistoryState = {
  past: HistoryEntry[];
  future: DraftChanges[];
  /** Open `beginHistoryGroup` nesting depth (prompt 17a). */
  groupDepth: number;
  /** First undo entry for the open group has been pushed (separate from prior edits). */
  groupHasEntry: boolean;
};

export function createHistory(): HistoryState {
  return { past: [], future: [], groupDepth: 0, groupHasEntry: false };
}

export function historyGroupDepth(history: HistoryState): number {
  return history.groupDepth;
}

export function isHistoryGroupOpen(history: HistoryState): boolean {
  return history.groupDepth > 0;
}

export function beginHistoryGroup(history: HistoryState): HistoryState {
  return {
    ...history,
    groupDepth: history.groupDepth + 1,
    groupHasEntry:
      history.groupDepth === 0 ? false : history.groupHasEntry,
  };
}

export function endHistoryGroup(history: HistoryState): HistoryState {
  const groupDepth = Math.max(0, history.groupDepth - 1);
  return {
    ...history,
    groupDepth,
    groupHasEntry: groupDepth === 0 ? false : history.groupHasEntry,
  };
}

/** Merge into the top undo step while a group is open (one undo for the batch). */
export function extendHistoryGroup(
  history: HistoryState,
  inverse: DraftChanges,
): HistoryState {
  if (history.groupDepth === 0) {
    return pushHistory(history, inverse);
  }
  if (!history.groupHasEntry || history.past.length === 0) {
    return { ...pushHistory(history, inverse), groupHasEntry: true };
  }
  const past = [...history.past];
  const top = past[past.length - 1]!;
  past[past.length - 1] = { inverse: mergeChanges(inverse, top.inverse) };
  return { ...history, past, future: [], groupHasEntry: true };
}

export function pushHistory(
  history: HistoryState,
  inverse: DraftChanges,
  clearsRedo = true,
): HistoryState {
  const past = [...history.past, { inverse }];
  if (past.length > HISTORY_CAP) past.shift();
  return {
    past,
    future: clearsRedo ? [] : [...history.future],
    groupDepth: history.groupDepth,
    groupHasEntry: history.groupHasEntry,
  };
}

export function canUndo(history: HistoryState): boolean {
  return history.past.length > 0;
}

export function canRedo(history: HistoryState): boolean {
  return history.future.length > 0;
}

export function undo(
  doc: EditorDoc,
  history: HistoryState,
): { doc: EditorDoc; history: HistoryState } | null {
  if (!canUndo(history)) return null;
  const past = [...history.past];
  const { inverse } = past.pop()!;
  const docAfter = doc;
  const nextDoc = applyInverse(docAfter, inverse);
  const forward = upsertChanges(docAfter, snapshotDoc(nextDoc));
  return {
    doc: nextDoc,
    history: {
      past,
      future: [forward, ...history.future],
      groupDepth: history.groupDepth,
      groupHasEntry: history.groupHasEntry,
    },
  };
}

export function redo(
  doc: EditorDoc,
  history: HistoryState,
): { doc: EditorDoc; history: HistoryState } | null {
  if (!canRedo(history)) return null;
  const future = [...history.future];
  const forward = future.shift()!;
  const beforeRedo = snapshotDoc(doc);
  const nextDoc = applyDraftToDoc(doc, forward);
  const revision = doc.revision;
  nextDoc.revision = revision;
  const inverse = upsertChanges(nextDoc, beforeRedo);
  return {
    doc: nextDoc,
    history: {
      past: [...history.past, { inverse }],
      future,
      groupDepth: history.groupDepth,
      groupHasEntry: history.groupHasEntry,
    },
  };
}

/** Rough retained bytes for history diagnostics. */
export function historyMemoryBytes(history: HistoryState): number {
  const json = JSON.stringify(history);
  return json.length;
}
