import { unstable_isUnrecognizedActionError } from "next/navigation";

export const domainInputStorageKey = (siteId: string) =>
  `studiolo:domain-input:${siteId}`;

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
    window.location.reload();
    return;
  }
  onFailed();
}

export function readSavedDomainInput(siteId: string): string | null {
  try {
    const key = domainInputStorageKey(siteId);
    const value = sessionStorage.getItem(key);
    if (value) sessionStorage.removeItem(key);
    return value;
  } catch {
    return null;
  }
}
