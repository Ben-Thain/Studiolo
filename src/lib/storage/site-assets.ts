import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";
const CLIENT_ROOM_BUCKET = "client-room-files";

type Admin = ReturnType<typeof createAdminClient>;

async function removeListedPaths(
  bucket: ReturnType<Admin["storage"]["from"]>,
  paths: string[],
): Promise<void> {
  if (!paths.length) return;
  const { error } = await bucket.remove(paths);
  if (error) throw error;
}

async function removeAllUnderPrefix(
  bucket: ReturnType<Admin["storage"]["from"]>,
  prefix: string,
): Promise<void> {
  for (;;) {
    const { data, error } = await bucket.list(prefix, {
      limit: 1000,
      offset: 0,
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
    if (files.length === 0 && folders.length === 0) break;
  }
}

/** Removes client-room file objects for every link on the site. Idempotent. */
export async function removeSiteClientRoomStorage(
  admin: Admin,
  siteId: string,
): Promise<void> {
  const { data: links, error: linksError } = await admin
    .from("client_links")
    .select("id")
    .eq("site_id", siteId);
  if (linksError) throw linksError;
  const linkIds = (links ?? []).map((row) => row.id);
  if (!linkIds.length) return;

  const { data: files, error: filesError } = await admin
    .from("client_room_files")
    .select("storage_path")
    .in("link_id", linkIds);
  if (filesError) throw filesError;

  const paths = (files ?? [])
    .map((row) => row.storage_path)
    .filter((path): path is string => Boolean(path));
  if (!paths.length) return;

  const bucket = admin.storage.from(CLIENT_ROOM_BUCKET);
  for (let offset = 0; offset < paths.length; offset += 1000) {
    await removeListedPaths(bucket, paths.slice(offset, offset + 1000));
  }
}

/** Removes every object under `{siteId}/` (draft and published). Idempotent. */
export async function removeSiteStorage(
  admin: Admin,
  siteId: string,
): Promise<void> {
  await removeSiteClientRoomStorage(admin, siteId);
  const bucket = admin.storage.from(BUCKET);
  await removeAllUnderPrefix(bucket, siteId);
}