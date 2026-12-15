import type { Metadata } from "next";
import { AuthPanel } from "@/components/auth/auth-panel";
import { WordmarkBar } from "@/components/auth/wordmark";
import { appBrandMetadata, appShareMetadata } from "@/lib/brand/metadata";
import { safeNext } from "@/lib/auth/next";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
  title: "Create an account · Studiolo",
  ...appBrandMetadata,
  ...appShareMetadata,
};

type Props = { searchParams: Promise<{ next?: string | string[] }> };

export default async function SignupPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <>
      <WordmarkBar />
      <AuthPanel
        mode="signup"
        googleEnabled={await isGoogleEnabled()}
        next={safeNext(typeof next === "string" ? next : null)}
      />
    </>
  );
}
