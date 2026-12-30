"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { StatusDot } from "@/components/ui/top-bar";
import type { PublishSiteProps } from "@/components/sites/publish-control";
import { SITES_COPY } from "@/lib/sites/copy";
import { shareOrCopyUrl } from "@/lib/share";
import { useToast } from "@/components/ui/toast";
import {
  MOBILE_CHROME_HEADER,
  MOBILE_CHROME_HEADER_ROW,
} from "@/lib/site-shell/mobile-header";
import { cn } from "@/lib/utils";

export function SiteMobilePreviewHeader({ site }: { site: PublishSiteProps }) {
  const { toast } = useToast();
  const [shareBusy, setShareBusy] = useState(false);
  const statusLabel = site.status === "live" ? "Live" : "Draft";
  const live = site.status === "live" && Boolean(site.url);

  const onShare = () => {
    if (!live || shareBusy) return;
    setShareBusy(true);
    void shareOrCopyUrl({ title: site.name, url: site.url })
      .then((result) => {
        if (result === "copied") {
          toast({ message: "Link copied", region: "site" });
        }
      })
      .finally(() => setShareBusy(false));
  };

  return (
    <header
      className={cn(
        "flex items-center gap-1 border-b border-black/[0.06] bg-[#FFFFFF] px-1 min-[900px]:hidden",
        MOBILE_CHROME_HEADER,
        MOBILE_CHROME_HEADER_ROW,
      )}
    >
      <Link
        href="/sites"
        className="inline-flex size-11 shrink-0 items-center justify-center text-ink"
      >
        <Icon name="chevron-left" size={20} />
        <span className="sr-only">{SITES_COPY.backToSites}</span>
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 px-1">
        <span className="truncate text-[15px] font-medium leading-5 text-ink">
          {site.name}
        </span>
        <StatusDot status={site.status} />
        <span className="sr-only">{statusLabel}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!live}
        className={cn(
          "shrink-0 px-2 text-[13px]",
          !live && "text-[#C7C7CC]",
        )}
        onClick={onShare}
      >
        {SITES_COPY.companion.share}
      </Button>
      {live ? (
        <a
          href={site.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 shrink-0 items-center px-2 text-[13px] font-medium text-ink"
        >
          {SITES_COPY.companion.open}
        </a>
      ) : (
        <span
          className="inline-flex h-9 shrink-0 items-center px-2 text-[13px] font-medium text-[#C7C7CC]"
          aria-disabled
        >
          {SITES_COPY.companion.open}
        </span>
      )}
    </header>
  );
}