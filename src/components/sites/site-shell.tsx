"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  MobileScrollRootProvider,
  useMainScrollRef,
} from "@/components/ui/mobile-scroll-root";
import { MobileRouteTransition } from "@/components/ui/mobile-route-transition";
import { MobileInteractiveSwipeBack } from "@/components/ui/mobile-interactive-swipe-back";
import { siteMobileSwipeBackHref } from "@/lib/navigation/mobile-back";
import { Button } from "@/components/ui/button";
import {
  TopBreadcrumb,
  type BreadcrumbSegment,
} from "@/components/ui/breadcrumb";
import { Settings } from "lucide-react";
import { Icon, type IconName } from "@/components/ui/icons";
import { MobileNavBar } from "@/components/ui/mobile";
import {
  SiteShellChromeProvider,
  useSiteShellChrome,
} from "@/components/sites/site-shell-chrome-context";
import {
  SiteMobileTabBar,
  type SiteMobileTabId,
} from "@/components/sites/site-mobile-tab-bar";
import { SiteMobilePreviewHeader } from "@/components/sites/site-mobile-preview-header";
import {
  SidebarBrandHeader,
  SidebarRow,
  SidebarShell,
  SidebarSiteRow,
} from "@/components/ui/sidebar";
import { ToastRegion } from "@/components/ui/toast";
import {
  PublishControl,
  type PublishSiteProps,
} from "@/components/sites/publish-control";
import { StatusDot } from "@/components/ui/top-bar";
import { TopBar } from "@/components/ui/top-bar";
import {
  AREA_COPY,
  CLIENT_COPY,
  FORM_COPY,
  SITES_COPY,
} from "@/lib/sites/copy";
import { cn } from "@/lib/utils";
import {
  EditorShellSlotsProvider,
  useEditorShellSlots,
} from "./editor-shell-slots";
import { useEditorHref } from "./editor-href";
import { setAgentSiteMeta } from "@/lib/agent/site-meta";
import { BloubPressTrigger } from "@/components/agent/bloub-press-trigger";
import { useAgent } from "@/components/agent/agent-provider";

export type ShellSite = PublishSiteProps;

type NavId = "editor" | "pages" | "clients" | "stats" | "settings" | "preview";

type BreadcrumbTailState = { path: string; label: string } | null;

const BreadcrumbTailContext = createContext<{
  setTail: (value: BreadcrumbTailState) => void;
} | null>(null);

const SITE_ITEMS: { id: NavId; label: string; icon: IconName }[] = [
  { id: "editor", label: SITES_COPY.nav.editor, icon: "pencil" },
  { id: "pages", label: SITES_COPY.nav.pages, icon: "document" },
  { id: "stats", label: SITES_COPY.nav.stats, icon: "chart" },
  { id: "clients", label: SITES_COPY.nav.clients, icon: "mail" },
  { id: "settings", label: SITES_COPY.nav.settings, icon: "gear" },
];

function mobileTabArea(pathname: string, siteId: string): SiteMobileTabId {
  const root = `/sites/${siteId}`;
  if (pathname === root || pathname === `${root}/`) return "preview";
  const base = pathname.slice(`${root}/`.length);
  if (base.startsWith("pages")) return "preview";
  if (
    base.startsWith("clients") ||
    base.startsWith("submissions") ||
    base.startsWith("rooms/") ||
    base.startsWith("settings/client-links") ||
    base.startsWith("settings/contact-form")
  ) {
    return "clients";
  }
  if (base.startsWith("stats")) return "stats";
  if (base.startsWith("settings")) return "settings";
  return "preview";
}

function navArea(pathname: string, siteId: string): NavId {
  const root = `/sites/${siteId}`;
  if (pathname === root || pathname === `${root}/`) return "preview";
  const base = pathname.slice(`${root}/`.length);
  if (
    base.startsWith("clients") ||
    base.startsWith("submissions") ||
    base.startsWith("rooms/") ||
    base.startsWith("settings/client-links") ||
    base.startsWith("settings/contact-form")
  ) {
    return "clients";
  }
  const segment = base.split("/")[0];
  if (segment === "pages") return "pages";
  if (segment === "stats") return "stats";
  if (segment === "settings") return "settings";
  return "editor";
}

function breadcrumbSegments(
  pathname: string,
  siteId: string,
  tail: string | null,
): BreadcrumbSegment[] {
  const rest = pathname.slice(`/sites/${siteId}/`.length);
  if (
    rest.startsWith("settings/contact-form") ||
    rest.startsWith("clients/form")
  ) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: FORM_COPY.title },
    ];
  }
  if (rest.startsWith("settings/client-links")) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: CLIENT_COPY.clientLinks },
    ];
  }
  const clientRoomMatch = rest.match(/^clients\/([^/]+)(?:\/|$)/);
  if (
    clientRoomMatch &&
    clientRoomMatch[1] !== "enquiries" &&
    clientRoomMatch[1] !== "form"
  ) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: tail?.trim() || "Room" },
    ];
  }
  const clientEnquiryMatch = rest.match(/^clients\/enquiries\/([^/]+)/);
  if (clientEnquiryMatch) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: tail?.trim() || "Enquiry" },
    ];
  }
  if (rest.startsWith("settings/domain")) {
    return [
      { label: SITES_COPY.nav.settings, href: `/sites/${siteId}/settings` },
      { label: "Custom domain" },
    ];
  }
  const roomMatch = rest.match(/^rooms\/([^/]+)/);
  if (roomMatch) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: tail?.trim() || "Room" },
    ];
  }
  const subMatch = rest.match(/^submissions\/([^/]+)/);
  if (subMatch) {
    return [
      {
        label: SITES_COPY.nav.clients,
        href: `/sites/${siteId}/clients`,
      },
      { label: tail?.trim() || "Enquiry" },
    ];
  }
  return [];
}

function SiteMobileBloubFallback() {
  const { open, setOpen } = useAgent();
  if (open) return null;
  return (
    <BloubPressTrigger
      size={30}
      buttonSize={48}
      onTap={() => setOpen(true)}
      className="bloub-frost fixed right-3 bottom-[calc(10px+env(safe-area-inset-bottom,0px))] z-40 rounded-full min-[900px]:hidden"
    />
  );
}

function SiteShellLayout({
  site,
  pages,
  homePageId,
  trialText,
  initials,
  accountName,
  unreadEnquiries,
  children,
}: {
  site: ShellSite;
  pages: { id: string; title: string }[];
  homePageId: string;
  trialText: string;
  initials: string;
  accountName: string;
  unreadEnquiries: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const area = navArea(pathname, site.id);
  const mobileTab = mobileTabArea(pathname, site.id);
  const editorHref = useEditorHref(
    site.id,
    homePageId,
    pages.map((page) => page.id),
  );
  const slots = useEditorShellSlots();
  const { tabBarVisible, tabBarInsetCss } = useSiteShellChrome();
  const mainScrollRef = useMainScrollRef();
  const [breadcrumbTail, setBreadcrumbTail] =
    useState<BreadcrumbTailState>(null);
  const breadcrumbLabel =
    breadcrumbTail?.path === pathname ? breadcrumbTail.label : null;
  const breadcrumbApi = useMemo(
    () => ({ setTail: setBreadcrumbTail }),
    [setBreadcrumbTail],
  );

  useEffect(() => {
    if (area !== "editor") return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") return;
      event.preventDefault();
      const wide = window.matchMedia("(min-width: 900px)").matches;
      window.dispatchEvent(
        new CustomEvent("studiolo-open-publish", {
          detail: wide ? "popover" : "sheet",
        }),
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [area]);

  const hrefOf = (id: NavId) => {
    if (id === "editor") return editorHref;
    if (id === "clients") return `/sites/${site.id}/clients`;
    return `/sites/${site.id}/${id}`;
  };

  const statusLabel = site.status === "live" ? "Live" : "Draft";
  const initial = site.name.trim().slice(0, 1).toUpperCase() || "S";
  const crumbs = breadcrumbSegments(pathname, site.id, breadcrumbLabel);
  const publishTone = area === "editor" ? "primary" : "outlined";
  const customDomainMobile =
    pathname === `/sites/${site.id}/settings/domain`;
  const swipeBackHref = siteMobileSwipeBackHref(pathname, site.id);

  useEffect(() => {
    setAgentSiteMeta({
      siteName: site.name,
      unread: unreadEnquiries > 0,
    });
    return () => setAgentSiteMeta({});
  }, [site.name, unreadEnquiries]);

  return (
    <BreadcrumbTailContext.Provider value={breadcrumbApi}>
      <div
        className={cn(
          "flex min-h-dvh flex-col min-[900px]:h-dvh min-[900px]:max-h-dvh min-[900px]:flex-row min-[900px]:overflow-hidden",
          area === "editor" && "h-dvh max-h-dvh overflow-hidden min-[900px]:flex",
        )}
      >
        <aside
          aria-label="Site"
          className="sticky top-0 hidden h-dvh shrink-0 min-[900px]:block"
        >
          <SidebarShell
            navLabel="Site"
            header={<SidebarBrandHeader />}
            extra={
              area === "editor" ? (
                <span
                  ref={(node) => slots.bindLayersRef(node)}
                  data-layers-slot=""
                  className="sr-only"
                  aria-hidden
                />
              ) : null
            }
          >
            <SidebarSiteRow
              as={Link}
              href="/sites"
              prefetch
              name={site.name}
              status={site.status}
              initial={initial}
            />
            {SITE_ITEMS.map((item) => (
              <SidebarRow
                key={item.id}
                as={Link}
                href={hrefOf(item.id)}
                prefetch
                selected={area === item.id}
                icon={
                  item.id === "settings" ? (
                    <Settings size={16} />
                  ) : (
                    <Icon name={item.icon} size={16} />
                  )
                }
                badge={
                  item.id === "clients" && unreadEnquiries > 0 ? (
                    <span
                      className="text-xs text-ink-3 tabular"
                      aria-hidden
                      title={`${unreadEnquiries} on Clients (enquiries or unread rooms)`}
                    >
                      {unreadEnquiries}
                    </span>
                  ) : undefined
                }
              >
                {item.label}
              </SidebarRow>
            ))}
          </SidebarShell>
        </aside>

        <MobileInteractiveSwipeBack
          backHref={swipeBackHref}
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          <div
            className={cn(
              "sticky top-0 z-20 hidden min-[900px]:block",
              area === "editor" &&
                "border-b border-black/[0.06] bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/80",
            )}
          >
            <TopBar
              left={
                area === "editor" ? (
                  <div
                    ref={(node) => slots.bindToolbarLeftRef(node)}
                    data-editor-toolbar-left=""
                    className="flex min-w-0 items-center gap-2"
                  />
                ) : crumbs.length > 0 ? (
                  <TopBreadcrumb segments={crumbs} />
                ) : null
              }
              right={
                <>
                  {area === "editor" ? (
                    <div
                      ref={(node) => slots.bindToolbarRightRef(node)}
                      data-editor-toolbar-right=""
                      className="flex items-center gap-2"
                    />
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      href={editorHref}
                      icon={<Icon name="pencil" size={14} />}
                      className="text-ink-2"
                    >
                      {SITES_COPY.openEditor}
                    </Button>
                  )}
                  <PublishControl
                    site={site}
                    size="sm"
                    placement="popover"
                    tone={publishTone}
                  />
                </>
              }
            />
          </div>

          <div className="sticky top-0 z-20 min-[900px]:hidden">
            {customDomainMobile ? (
              <header className="flex h-11 items-center border-b border-line bg-bg px-1">
                <Link
                  href={`/sites/${site.id}/settings`}
                  className="inline-flex h-11 items-center gap-0.5 px-2 text-base leading-6 text-ink"
                >
                  <Icon name="chevron-left" size={20} aria-hidden />
                  {AREA_COPY.backToSettings}
                </Link>
              </header>
            ) : area === "preview" ? (
              <SiteMobilePreviewHeader site={site} />
            ) : (
              <MobileNavBar
                title={site.name}
                backHref="/sites"
                backLabel={SITES_COPY.backToSites}
                subtitle={
                  <>
                    <StatusDot status={site.status} />
                    <span className="ml-1.5">{statusLabel}</span>
                    {site.passwordOn ? (
                      <Icon
                        name="lock"
                        size={12}
                        className="ml-1.5 text-ink-3"
                        aria-hidden
                      />
                    ) : null}
                  </>
                }
              />
            )}
            {area === "editor" ? (
              <div
                ref={(node) => slots.bindMobileSaveRef(node)}
                data-mobile-editor-save=""
                className="sr-only min-[900px]:hidden"
                aria-live="polite"
              />
            ) : null}
          </div>

          <ToastRegion id="site" className="flex min-h-0 min-w-0 flex-1">
            <MobileScrollRootProvider scrollRef={mainScrollRef}>
              <main
                ref={mainScrollRef}
                className={cn(
                  "min-w-0 flex-1 max-[899px]:pb-[var(--site-tab-inset)]",
                  area === "editor"
                    ? "hidden min-h-0 min-w-0 flex-1 overflow-x-hidden bg-canvas p-0 min-[900px]:flex"
                    : area === "preview"
                      ? "flex min-h-0 flex-col overflow-hidden bg-white p-0"
                      : pathname.match(/\/clients\/[^/]+/)
                        ? "flex min-h-0 flex-col overflow-hidden bg-white p-0"
                        : "overflow-y-auto bg-white pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]",
                )}
                style={
                  {
                    "--site-tab-inset": tabBarInsetCss,
                  } as CSSProperties
                }
              >
                <MobileRouteTransition>{children}</MobileRouteTransition>
              </main>
            </MobileScrollRootProvider>
          </ToastRegion>
        </MobileInteractiveSwipeBack>

        {tabBarVisible ? (
          <SiteMobileTabBar
            siteId={site.id}
            active={mobileTab}
            unreadEnquiries={unreadEnquiries}
          />
        ) : (
          <SiteMobileBloubFallback />
        )}
      </div>
    </BreadcrumbTailContext.Provider>
  );
}

export function SiteShell({
  site,
  pages,
  homePageId,
  trialText,
  initials,
  accountName,
  unreadEnquiries,
  children,
}: {
  site: ShellSite;
  pages: { id: string; title: string }[];
  homePageId: string;
  trialText: string;
  initials: string;
  accountName: string;
  unreadEnquiries: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const area = navArea(pathname, site.id);
  const layout = (
    <SiteShellLayout
      site={site}
      pages={pages}
      homePageId={homePageId}
      trialText={trialText}
      initials={initials}
      accountName={accountName}
      unreadEnquiries={unreadEnquiries}
    >
      {children}
    </SiteShellLayout>
  );
  const body = (
    <SiteShellChromeProvider>{layout}</SiteShellChromeProvider>
  );
  if (area === "editor") {
    return <EditorShellSlotsProvider>{body}</EditorShellSlotsProvider>;
  }
  return body;
}

/** Lets a sub-page set the trailing breadcrumb label (e.g. enquiry name). */
export function SiteBreadcrumbTail({ label }: { label: string }) {
  const pathname = usePathname();
  const ctx = useContext(BreadcrumbTailContext);
  useLayoutEffect(() => {
    const trimmed = label.trim();
    ctx?.setTail(trimmed ? { path: pathname, label: trimmed } : null);
    return () => ctx?.setTail(null);
  }, [label, pathname, ctx]);
  return null;
}
