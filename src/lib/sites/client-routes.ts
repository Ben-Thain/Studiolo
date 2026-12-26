/** Canonical Clients area paths (prompt 14b). Legacy URLs redirect here. */

export function siteClientsPath(siteId: string): string {
  return `/sites/${siteId}/clients`;
}

export function siteClientRoomPath(siteId: string, linkId: string): string {
  return `/sites/${siteId}/clients/${linkId}`;
}

export function siteClientEnquiryPath(
  siteId: string,
  submissionId: string,
): string {
  return `/sites/${siteId}/clients/enquiries/${submissionId}`;
}

export function siteClientFormPath(siteId: string): string {
  return `/sites/${siteId}/clients/form`;
}