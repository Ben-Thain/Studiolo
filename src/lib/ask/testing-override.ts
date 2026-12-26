/** TODO(pre-launch): remove testingOverride before public launch */
export function skipAskDailyLimitForTesting(
  testingOverride?: boolean,
): boolean {
  return testingOverride === true;
}