import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";

type Admin = ReturnType<typeof createAdminClient>;

async function removeListedPaths(
  bucket: ReturnType<Admin["storage"]["from"]>,
  paths: string[],
): Promise<void> {
  if (!paths.length) return;
  await bucket.remove(paths);
}

async function removeAllUnderPrefix(
  bucket: ReturnType<Admin["storage"]["from"]>,
  prefix: string,
): Promise<void> {
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(prefix, {
      limit: 1000,
      offset,
    });
    if (error) throw error;
    if (!data?.length) break;
    const files = data
      .filter((entry) => entry.id !== null)
      .map((entry) => `${prefix}/${entry.name}`);
    const folders = data.filter((entry) => entry.id === null);
    await removeListedPaths(bucket, files);
    for (const folder of folders) {
      await removeAllUnderPrefix(bucket, `${prefix}/${folder.name}`);
    }
    if (data.length < 1000) break;
  }
}

/** Removes every object under `{siteId}/` (draft and published). Idempotent. */
export async function removeSiteStorage(
  admin: Admin,
  siteId: string,
): Promise<void> {
  const bucket = admin.storage.from(BUCKET);
  await removeAllUnderPrefix(bucket, siteId);
}