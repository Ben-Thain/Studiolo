import { addressUrl, canonicalAddress } from "@/lib/addresses";

export function clientLinkUrl(input: {
  slug: string;
  token: string;
  canonicalHost: string | null;
  appOrigin: string;
}): string {
  const address = canonicalAddress(
    { slug: input.slug },
    input.canonicalHost
      ? { hostname: input.canonicalHost, status: "connected" }
      : null,
  );
  const publicBase = addressUrl(address);
  if (input.canonicalHost) {
    const origin = publicBase.replace(/\/$/, "");
    return `${origin}/c/${input.token}`;
  }
  const app = input.appOrigin.replace(/\/$/, "");
  return `${app}/s/${input.slug}/c/${input.token}`;
}
