import { unstable_isUnrecognizedActionError } from "next/navigation";

export const domainInputStorageKey = (siteId: string) =>
  `studiolo:domain-input:${siteId}`;

const restoredBySite = new Map<string, boolean>();

export function handleDomainServerActionError(
  siteId: string,
  error: unknown,
  savedInput: string,
  onReloading: () => void,
  onFailed: () => void,
): void {
  if (unstable_isUnrecognizedActionError(error)) {
    try {
      sessionStorage.setItem(domainInputStorageKey(siteId), savedInput);
    } catch {
      /* private mode */
    }
    onReloading();
    window.setTimeout(() => window.location.reload(), 600);
    return;
  }
  onFailed();
}

export function readSavedDomainInput(siteId: string): string | null {
  if (restoredBySite.get(siteId)) return null;
  try {
    return sessionStorage.getItem(domainInputStorageKey(siteId));
  } catch {
    return null;
  }
}

export function commitSavedDomainInput(siteId: string): void {
  try {
    sessionStorage.removeItem(domainInputStorageKey(siteId));
  } catch {
    /* private mode */
  }
  restoredBySite.set(siteId, true);
}
