"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { iosTapHaptic, IOS_TAB_SPRING } from "@/lib/motion/ios";
import { Settings } from "lucide-react";
import { BloubAvatar } from "@/components/agent/bloub-avatar";
import { useAgent } from "@/components/agent/agent-provider";
import { Icon, type IconName } from "@/components/ui/icons";
import { BLOUB_COPY } from "@/lib/agent/copy";
import { cn } from "@/lib/utils";
import { SITES_COPY } from "@/lib/sites/copy";

export type SiteMobileTabId = "clients" | "preview" | "stats" | "settings";

const TABS: { id: SiteMobileTabId; label: string; icon: IconName }[] = [
  { id: "clients", label: SITES_COPY.nav.clients, icon: "mail" },
  { id: "preview", label: SITES_COPY.nav.preview, icon: "eye" },
  { id: "stats", label: SITES_COPY.nav.stats, icon: "chart" },
  { id: "settings", label: SITES_COPY.nav.settings, icon: "gear" },
];

export function SiteMobileTabBar({
  siteId,
  active,
  unreadEnquiries,
  className,
}: {
  siteId: string;
  active: SiteMobileTabId;
  unreadEnquiries: number;
  className?: string;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { setOpen, prefs, bloubState } = useAgent();
  const [pending, setPending] = useState<{ href: string; from: string } | null>(
    null,
  );
  const navigating = pending !== null && pathname === pending.from;

  const hrefOf = (id: SiteMobileTabId) => {
    if (id === "preview") return `/sites/${siteId}`;
    if (id === "clients") return `/sites/${siteId}/clients`;
    return `/sites/${siteId}/${id}`;
  };

  return (
    <nav
      aria-label="Site"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(10px,env(safe-area-inset-bottom))] min-[900px]:hidden",
        className,
      )}
    >
      <div className="pointer-events-auto flex w-full max-w-md items-end gap-2">
      <div className="bloub-frost flex min-w-0 flex-1 items-stretch rounded-full p-1">
        {TABS.map((tab) => {
          const href = hrefOf(tab.id);
          const isCurrent = navigating
            ? pending.href === href
            : active === tab.id;

          return (
            <Link
              key={tab.id}
              href={href}
              prefetch
              onClick={() => setPending({ href, from: pathname })}
              aria-current={active === tab.id ? "page" : undefined}
              className={cn(
                "pressable relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 pt-0.5 text-[11px] leading-[14px] transition-colors duration-150",
                isCurrent ? "text-[#111111]" : "text-[#6E6E73]",
              )}
            >
              {isCurrent ? (
                <motion.span
                  layoutId={reduce ? undefined : "site-tab-indicator"}
                  className="absolute inset-0 rounded-full bg-[#F2F2F5]"
                  transition={IOS_TAB_SPRING}
                />
              ) : null}
              <motion.span
                className="relative z-[1] inline-flex"
                animate={
                  isCurrent && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }
                }
                transition={
                  isCurrent ? { duration: 0.28, ease: [0.2, 0.9, 0.2, 1] } : undefined
                }
              >
                {tab.id === "settings" ? (
                  <Settings
                    size={22}
                    className={cn(
                      "shrink-0",
                      isCurrent ? "text-[#111111]" : "text-[#6E6E73]",
                    )}
                  />
                ) : (
                  <Icon
                    name={tab.icon}
                    size={22}
                    className={cn(
                      "shrink-0",
                      isCurrent ? "text-[#111111]" : "text-[#6E6E73]",
                    )}
                  />
                )}
                {tab.id === "clients" && unreadEnquiries > 0 ? (
                  <span
                    className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-[#111111]"
                    aria-label={`${unreadEnquiries} unread`}
                  />
                ) : null}
              </motion.span>
              <span className="relative z-[1] max-w-full truncate">{tab.label}</span>
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        aria-label={BLOUB_COPY.landmark}
        onClick={() => {
          iosTapHaptic();
          setOpen(true);
        }}
        className="pressable bloub-frost inline-flex size-12 shrink-0 items-center justify-center rounded-full touch-manipulation [-webkit-tap-highlight-color:transparent]"
      >
        <BloubAvatar
          size={28}
          color={prefs.color}
          shape={prefs.shape}
          state={bloubState}
        />
      </button>
      </div>
    </nav>
  );
}
