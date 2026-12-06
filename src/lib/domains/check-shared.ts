export type WrongRecordRow = {
  type: string;
  name: string;
  found: string;
  shouldBe: string;
};

export function formatExpiryDate(createdAt: string): string {
  const created = new Date(createdAt);
  const expiry = new Date(created.getTime() + 7 * 24 * 60 * 60 * 1000);
  return expiry.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
