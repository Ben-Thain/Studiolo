/** Edge-safe gate secret read (no server-only import). */
export function readGateSecret(
  source: NodeJS.ProcessEnv = process.env,
): string {
  return source.SITE_GATE_SECRET?.trim() ?? "";
}

export function readIpHashSalt(
  source: NodeJS.ProcessEnv = process.env,
): string {
  return source.IP_HASH_SALT?.trim() ?? "";
}
