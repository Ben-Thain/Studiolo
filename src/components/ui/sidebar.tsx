import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { StatusDot } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

export function SidebarFooter({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 border-t border-black/[0.07] pt-3">{children}</div>
  );
}

/** Shared sidebar brand lockup (11b2 / site shell). Link keeps /sites reachable from Main. */
export function SidebarBrandHeader({ href = "/sites" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-10 items-center rounded-control"
    >
      <BrandMark size={17} />
    </Link>
  );
}

/** Shared trial + account footer (home and site shells). */
export function SidebarAccountFooter({
  trialText,
  initials,
  name,
}: {
  trialText: string;
  initials: string;
  name: string;
}) {
  return (
    <div data-sidebar-footer="">
      <TrialLine>{trialText}</TrialLine>
      <AccountRow initials={initials} name={name} />
    </div>
  );
}

export function SidebarShell({
  header,
  children,
  extra,
  footer,
  navLabel,
  className,
}: {
  header: ReactNode;
  children: ReactNode;
  extra?: ReactNode;
  footer?: ReactNode;
  navLabel: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full w-[224px] shrink-0 flex-col border-r border-black/[0.06] bg-[#FFFFFF] px-3 pt-5 pb-[18px]",
        className,
      )}
    >
      <div className="mb-[22px] shrink-0 px-2">{header}</div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <nav aria-label={navLabel} className="flex flex-col gap-0.5">
          {children}
        </nav>
        {extra}
      </div>
      {footer ? <SidebarFooter>{footer}</SidebarFooter> : null}
    </div>
  );
}

export function SidebarGroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2 pt-0 pb-1.5 text-[11px] font-medium tracking-[0.02em] text-[#8A8A86]">
      {children}
    </p>
  );
}

export function SidebarSiteRow({
  name,
  status,
  href,
  as,
  initial,
  prefetch,
}: {
  name: string;
  status: "live" | "draft";
  href: string;
  as?: ElementType;
  initial: string;
  prefetch?: boolean;
}) {
  const Component = as ?? "a";
  const live = status === "live";
  return (
    <Component
      href={href}
      prefetch={prefetch}
      title="Sites"
      className="mb-3 flex h-8 min-w-0 items-center gap-1.5 rounded-[14px] px-1 hover:bg-black/[0.04] focus-visible:bg-black/[0.04]"
    >
      <span className="sr-only">Back to Sites, </span>
      <span
        className="ml-[-4px] shrink-0 text-[14px] leading-none font-normal text-[#8A8A8A]"
        aria-hidden
      >
        ‹
      </span>
      <span className="inline-flex size-[18px] shrink-0 items-center justify-center rounded bg-ink text-[10px] leading-none font-medium text-bg">
        {initial}
      </span>
      <span className="min-w-0 truncate text-[13px] leading-5 font-medium text-ink">
        {name}
      </span>
      <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-[12.5px] leading-4 text-[#666666] tabular">
        <StatusDot status={status} />
        {live ? "Live" : "Draft"}
      </span>
    </Component>
  );
}

export function SidebarRow({
  icon,
  children,
  selected = false,
  href,
  as,
  forceState,
  badge,
  prefetch,
}: {
  icon?: ReactNode;
  children: ReactNode;
  selected?: boolean;
  href?: string;
  as?: ElementType;
  forceState?: "hover" | "focus" | "active";
  badge?: ReactNode;
  prefetch?: boolean;
}) {
  const className = cn(
    "flex h-[34px] w-full items-center gap-2 rounded-[14px] px-2 text-left text-[13.5px] text-[#525252] transition-colors duration-150",
    selected
      ? "bg-black/[0.06] font-medium text-[#0A0A0A]"
      : "font-normal hover:bg-black/[0.04] active:bg-black/[0.06]",
  );
  const content = (
    <>
      {icon ? (
        <span className={cn(selected ? "text-ink" : "text-ink-3")}>{icon}</span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge ? <span className="shrink-0 tabular">{badge}</span> : null}
    </>
  );
  if (!href) {
    return (
      <button
        type="button"
        data-sidebar-row=""
        data-force-state={forceState}
        aria-current={selected ? "page" : undefined}
        className={className}
      >
        {content}
      </button>
    );
  }
  const Component = as ?? "a";
  return (
    <Component
      href={href}
      prefetch={prefetch}
      data-sidebar-row=""
      data-force-state={forceState}
      aria-current={selected ? "page" : undefined}
      className={className}
    >
      {content}
    </Component>
  );
}

export function TrialLine({ children }: { children: ReactNode }) {
  return <p className="px-2 pt-2 text-xs leading-4 text-ink-3">{children}</p>;
}

export function AccountRow({
  initials,
  name,
}: {
  initials: string;
  name: string;
}) {
  return (
    <div className="flex h-10 min-w-0 items-center gap-2 px-2">
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs leading-4 font-medium text-bg">
        {initials}
      </span>
      <span
        className="min-w-0 truncate text-xs leading-4 text-[#666666]"
        title={name}
      >
        {name}
      </span>
    </div>
  );
}

/** @deprecated use SidebarSiteRow */
export function SidebarBack({
  children,
  href = "#sites",
  as,
  className,
}: {
  children: ReactNode;
  href?: string;
  as?: ElementType;
  className?: string;
}) {
  const Component = as ?? "a";
  return (
    <Component
      href={href}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-lg text-sm leading-5 font-normal text-ink-2",
        className,
      )}
    >
      {children}
    </Component>
  );
}

export function SidebarHeader({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center">{children}</div>;
}
