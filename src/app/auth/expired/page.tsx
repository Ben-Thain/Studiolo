import type { Metadata } from "next";
import { AuthPanel } from "@/components/auth/auth-panel";
import { WordmarkBar } from "@/components/auth/wordmark";
import { appBrandMetadata } from "@/lib/brand/metadata";
import { safeNext } from "@/lib/auth/next";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
  title: "This link has expired · Studiolo",
  ...appBrandMetadata,
};

type Props = {
  searchParams: Promise<{
    next?: string | string[];
    email?: string | string[];
  }>;
};

export default async function AuthExpiredPage({ searchParams }: Props) {
  const { next, email } = await searchParams;
  const prefill =
    typeof email === "string" && email.length <= 254 ? email.trim() : "";
  return (
    <>
      <WordmarkBar />
      <AuthPanel
        mode="expired"
        googleEnabled={await isGoogleEnabled()}
        next={safeNext(typeof next === "string" ? next : null)}
        initialEmail={prefill}
      />
    </>
  );
}
