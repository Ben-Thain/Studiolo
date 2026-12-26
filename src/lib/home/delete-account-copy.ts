const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

function countLabel(siteCount: number): string {
  if (siteCount <= 10) return NUMBER_WORDS[siteCount] ?? String(siteCount);
  return String(siteCount);
}

export type AccountDomainSummary = {
  count: number;
  /** When count === 1, the hostname shown in dialog copy. */
  hostname: string | null;
};

export function deleteAccountDomainClause(summary: AccountDomainSummary): string {
  if (summary.count <= 0) return "";
  if (summary.count === 1 && summary.hostname) {
    return `, and disconnects ${summary.hostname}`;
  }
  return `, and disconnects ${summary.count} custom domains`;
}

/** Block copy under the Delete account heading (d-account.png). */
export function deleteAccountBlockLead(siteCount: number): string {
  const end = "This can't be undone.";
  if (siteCount <= 0) return `Removes your account. ${end}`;
  if (siteCount === 1) {
    return `Removes your site, its images, submissions and domain. ${end}`;
  }
  const count = countLabel(siteCount);
  return `Removes all ${count} sites, their images, submissions and domains. ${end}`;
}

/** Dialog lead (d-delete-account.png). */
export function deleteAccountDialogLead(
  siteCount: number,
  domains: AccountDomainSummary,
): string {
  const domainClause = deleteAccountDomainClause(domains);
  const tail = ` Unlike deleting a site, this can't be undone.`;
  if (siteCount <= 0) {
    return `This deletes your account${domainClause}.${tail}`;
  }
  if (siteCount === 1) {
    return `This deletes your site with its pages, images and submissions${domainClause}.${tail}`;
  }
  const count = countLabel(siteCount);
  return `This deletes all ${count} sites with their pages, images and submissions${domainClause}.${tail}`;
}