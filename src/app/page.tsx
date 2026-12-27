import type { Metadata } from "next";
import { Wordmark } from "@/components/auth/wordmark";
import { Button } from "@/components/ui/button";
import { appBrandMetadata, appShareMetadata } from "@/lib/brand/metadata";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
  title: "Studiolo",
  ...appBrandMetadata,
  ...appShareMetadata,
};

import { AccountDeletedNotice } from "@/components/home/account-deleted-notice";

// Public landing. Signed-in visitors are sent to /sites by the middleware.
// `?ref=<slug>` (the "Made with Studiolo" credit) is accepted and ignored.

export default function LandingPage() {
  return (
    <>
      <header className="flex h-16 items-center justify-between px-6 min-[900px]:px-12">
        <Wordmark />
        {/* Ghost sm on desktop; a 44px tap target below 900px. */}
        <Button
          href="/login"
          variant="ghost"
          size="sm"
          className="max-[899px]:h-11 max-[899px]:rounded-full max-[899px]:bg-[#F3F3F5] max-[899px]:px-5 max-[899px]:text-base max-[899px]:font-medium max-[899px]:text-[#111111] max-[899px]:hover:bg-[#EFEFF1] min-[900px]:rounded-full min-[900px]:bg-[#F3F3F5] min-[900px]:px-4 min-[900px]:font-medium min-[900px]:text-[#111111] min-[900px]:hover:bg-[#EFEFF1]"
        >
          Log in
        </Button>
      </header>
      <main className="mx-auto w-full max-w-[600px] px-6 pt-16 pb-16 min-[900px]:px-12 min-[900px]:pt-[200px]">
        <AccountDeletedNotice />
        <h1 className="max-w-[600px] text-[40px] leading-[44px] font-medium tracking-[-0.03em] text-ink min-[900px]:text-[56px] min-[900px]:leading-[60px]">
          A stunning personal website, in 5 minutes.
        </h1>
        <p className="mt-6 max-w-[520px] text-lg leading-7 text-ink-2">
          Pages, photos and a contact form, published at your own address.
        </p>
        <div className="mt-10 flex flex-col gap-2 min-[900px]:flex-row min-[900px]:gap-3">
          <Button
            href="/signup"
            size="block"
            className="rounded-full border-0 bg-[#111111] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#111111]/90"
          >
            Get started
          </Button>
          <Button
            href="/login"
            variant="secondary"
            size="block"
            className="rounded-full border-0 bg-[#F3F3F5] text-[#111111] hover:bg-[#EFEFF1]"
          >
            Log in
          </Button>
        </div>
      </main>
    </>
  );
}
