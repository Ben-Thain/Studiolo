/** Published asset URLs served by the app (prompt 09). */
export function publishAssetUrl(publishId: string, assetId: string): string {
  return `/api/assets/${publishId}/${assetId}`;
}
