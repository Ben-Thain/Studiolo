/** Inputs for whether a soft-deleted site may be hard-purged (prompt 15). */
export type PurgeSiteCandidate = {
  deleted_at: string | null;
  purge_after: string | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Both must hold: `purge_after` is in the past, and the site was deleted more
 * than 30 days ago. Active or restorable rows are excluded.
 */
export function shouldHardPurgeSite(
  site: PurgeSiteCandidate,
  now: Date,
): boolean {
  if (!site.deleted_at || !site.purge_after) return false;
  const deletedAt = new Date(site.deleted_at);
  const purgeAfter = new Date(site.purge_after);
  if (Number.isNaN(deletedAt.getTime()) || Number.isNaN(purgeAfter.getTime())) {
    return false;
  }
  if (purgeAfter.getTime() >= now.getTime()) return false;
  const thirtyDaysAgo = new Date(now.getTime() - 30 * MS_PER_DAY);
  if (deletedAt.getTime() >= thirtyDaysAgo.getTime()) return false;
  return true;
}