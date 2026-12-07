/** Wall-clock window for automatic domain checks on the Check step. */
export const DOMAIN_CHECK_POLL_WINDOW_MS = 10 * 60 * 1000;

/**
 * Delays between automatic polls: 10s, 20s, 30s, then 60s until the window ends.
 */
export function domainCheckPollDelaysMs(): number[] {
  const delays = [10_000, 20_000, 30_000];
  let elapsed = delays.reduce((sum, value) => sum + value, 0);
  while (elapsed + 60_000 <= DOMAIN_CHECK_POLL_WINDOW_MS) {
    delays.push(60_000);
    elapsed += 60_000;
  }
  return delays;
}

export function domainCheckPollCount(): number {
  return domainCheckPollDelaysMs().length;
}
