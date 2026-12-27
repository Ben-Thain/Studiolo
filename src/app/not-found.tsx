import type { Metadata } from "next";
import { Wordmark } from "@/components/auth/wordmark";
import { Button } from "@/components/ui/button";
import { appBrandMetadata } from "@/lib/brand/metadata";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
  title: "Page not found · Studiolo",
  robots: { index: false, follow: false },
  ...appBrandMetadata,
};

// App 404 (app-404.png): unknown app routes, and notFound() for another
// user's or a deleted site id. Prompt 09 reuses this layout on public hosts.
export default function NotFound() {
  return (
    <>
      <header className="flex h-16 items-center border-b border-black/[0.06] px-6 min-[900px]:px-12">
        <Wordmark />
      </header>
      <main className="mx-auto w-full max-w-[528px] px-6 pt-16 min-[900px]:pt-[200px]">
        <h1 className="text-xl leading-7 font-medium tracking-[-0.01em] text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-5 text-ink-2">
          This page doesn&apos;t exist, or you&apos;re signed in to a different
          account.
        </p>
        <Button href="/sites" size="block" className="mt-6">
          Go to Sites
        </Button>
      </main>
    </>
  );
}
