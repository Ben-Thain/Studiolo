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
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  TopBreadcrumb,
  type BreadcrumbSegment,
} from "@/components/ui/breadcrumb";
import { Icon, type IconName } from "@/components/ui/icons";
import { MobileNavBar } from "@/components/ui/mobile";
import { Sheet } from "@/components/ui/sheet";
import {
  SidebarAccountFooter,
  SidebarBrandHeader,
  SidebarGroupLabel,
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

export type ShellSite = PublishSiteProps;

type NavId = "editor" | "pages" | "stats" | "settings" | "clients";

type BreadcrumbTailState = { path: string; label: string } | null;

const BreadcrumbTailContext = createContext<{
  setTail: (value: BreadcrumbTailState) => void;
} | null>(null);

const SITE_ITEMS: { id: NavId; label: string; icon: IconName }[] = [
  { id: "editor", label: SITES_COPY.nav.editor, icon: "pencil" },
  { id: "pages", label: SITES_COPY.nav.pages, icon: "document" },
  { id: "stats", label: SITES_COPY.nav.stats, icon: "chart" },
  { id: "settings", label: SITES_COPY.nav.settings, icon: "gear" },
];

const PHONE_MENU_ITEMS: { id: NavId; label: string; icon: IconName }[] = [
  ...SITE_ITEMS.slice(0, 2),
  { id: "clients", label: SITES_COPY.nav.clients, icon: "mail" },
  ...SITE_ITEMS.slice(2),
];

function editorPageOf(pathname: string, siteId: string): string | null {
  const match = pathname.match(new RegExp(`^/sites/${siteId}/editor/([^/]+)`));
  return match ? match[1] : null;
}

function navArea(pathname: string, siteId: string): NavId {
  const base = pathname.slice(`/sites/${siteId}/`.length);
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
  const editorPage = editorPageOf(pathname, site.id);
  const editorHref = useEditorHref(
    site.id,
    homePageId,
    pages.map((page) => page.id),
  );
  const slots = useEditorShellSlots();
  const [menuOpen, setMenuOpen] = useState(false);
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

  const pageTitle = pages.find((page) => page.id === editorPage)?.title;
  const statusLabel = site.status === "live" ? "Live" : "Draft";
  const initial = site.name.trim().slice(0, 1).toUpperCase() || "S";
  const crumbs = breadcrumbSegments(pathname, site.id, breadcrumbLabel);
  const publishTone = area === "editor" ? "primary" : "outlined";
  const customDomainMobile =
    pathname === `/sites/${site.id}/settings/domain`;

  return (
    <BreadcrumbTailContext.Provider value={breadcrumbApi}>
      <div className="flex min-h-dvh flex-col min-[900px]:h-dvh min-[900px]:max-h-dvh min-[900px]:flex-row min-[900px]:overflow-hidden">
        <aside
          aria-label="Site"
          className="sticky top-0 hidden h-dvh shrink-0 min-[900px]:block"
        >
          <SidebarShell
            navLabel="Site"
            header={<SidebarBrandHeader />}
            extra={
              area === "editor" ? (
                <div
                  ref={(node) => slots.bindLayersRef(node)}
                  data-layers-slot=""
                  className="mt-4 border-t border-line pt-3"
                >
                  <div
                    data-layers-fallback=""
                    className="flex h-[34px] items-center justify-between px-2 text-[13px] leading-4 text-ink-2"
                  >
                    <span>Layers</span>
                    <Icon
                      name="chevron-right"
                      size={14}
                      className="text-ink-3"
                    />
                  </div>
                </div>
              ) : null
            }
            footer={
              <SidebarAccountFooter
                trialText={trialText}
                initials={initials}
                name={accountName}
              />
            }
          >
            <SidebarSiteRow
              as={Link}
              href="/sites"
              name={site.name}
              status={site.status}
              initial={initial}
            />
            <SidebarGroupLabel>{SITES_COPY.sidebar.site}</SidebarGroupLabel>
            {SITE_ITEMS.map((item) => (
              <SidebarRow
                key={item.id}
                as={Link}
                href={hrefOf(item.id)}
                selected={area === item.id}
                icon={<Icon name={item.icon} size={16} />}
              >
                {item.label}
              </SidebarRow>
            ))}
            <div className="mt-6">
              <SidebarGroupLabel>
                {SITES_COPY.sidebar.clients}
              </SidebarGroupLabel>
              <SidebarRow
                as={Link}
                href={hrefOf("clients")}
                selected={area === "clients"}
                icon={<Icon name="mail" size={16} />}
                badge={
                  unreadEnquiries > 0 ? (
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
                {SITES_COPY.nav.clients}
              </SidebarRow>
            </div>
          </SidebarShell>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
            ) : (
              <MobileNavBar
                title={site.name}
                backHref="/sites"
                backLabel={SITES_COPY.backToSites}
                onTitle={() => setMenuOpen(true)}
                subtitle={
                  area === "editor" && pageTitle ? (
                    pageTitle
                  ) : (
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
                  )
                }
                action={
                  <span className="pr-1">
                    <PublishControl
                      site={site}
                      size="nav"
                      placement="sheet"
                      tone={publishTone}
                    />
                  </span>
                }
              />
            )}
            {area === "editor" ? (
              <div
                ref={(node) => slots.bindMobileSaveRef(node)}
                data-mobile-editor-save=""
                className="min-[900px]:hidden"
                aria-live="polite"
              />
            ) : null}
          </div>

          <ToastRegion id="site" className="flex min-h-0 min-w-0 flex-1">
            <main
              className={cn(
                "min-w-0 flex-1",
                area === "editor"
                  ? "flex min-h-0 min-w-0 flex-1 overflow-x-hidden bg-canvas p-0"
                  : "",
              )}
            >
              {children}
            </main>
          </ToastRegion>
        </div>

        <Sheet
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          title={site.name}
        >
          <p className="-mt-1 flex items-center gap-1.5 px-6 pb-4 text-[13px] leading-4 text-ink-3">
            <StatusDot status={site.status} />
            <span>{statusLabel}</span>
            {site.passwordOn ? (
              <Icon name="lock" size={12} className="text-ink-3" aria-hidden />
            ) : null}
            <span className="truncate">{site.address}</span>
          </p>
          <nav aria-label="Site">
            <ul>
              {PHONE_MENU_ITEMS.map((item) => (
                <li key={item.id}>
                  <Link
                    href={hrefOf(item.id)}
                    onClick={() => setMenuOpen(false)}
                    aria-current={area === item.id ? "page" : undefined}
                    className={cn(
                      "flex h-14 items-center gap-4 border-b border-line px-6 text-base leading-6 text-ink",
                      area === item.id && "font-medium",
                    )}
                  >
                    <Icon name={item.icon} size={20} className="text-ink-2" />
                    <span className="flex-1">{item.label}</span>
                    {item.id === "clients" && unreadEnquiries > 0 ? (
                      <span
                        className="text-sm text-ink-3 tabular"
                        aria-hidden
                        title={`${unreadEnquiries} unread`}
                      >
                        {unreadEnquiries}
                      </span>
                    ) : null}
                    {area === item.id ? (
                      <Icon name="check" size={16} className="text-ink" />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
            {site.status === "live" ? (
              <a
                href={site.url}
                target="_blank"
                rel="noopener"
                className="flex h-14 items-center gap-4 px-6 text-base leading-6 text-ink"
              >
                <Icon name="external" size={20} className="text-ink-2" />
                <span className="flex-1">{SITES_COPY.viewLive}</span>
              </a>
            ) : null}
          </nav>
        </Sheet>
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
  const body = (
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
