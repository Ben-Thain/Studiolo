import { ClientLinkServices } from "@/components/client-links/client-link-services";
import { LiveSiteCanvas } from "@/components/sites/live-site-canvas";
import { StudioloCredit } from "@/components/ui/credit";
import type { ClientLinkServiceRow } from "@/lib/client-links/types";
import type { SiteSnapshot } from "@/lib/publish/types";
import type { CanvasSection } from "@/lib/sites/data";

export function PublicSiteView({
  sections,
  snapshot,
  navPages,
  pageTitle,
  basePath,
  pageId,
  returnPath,
  creditHref,
  services,
}: {
  sections: CanvasSection[];
  snapshot: SiteSnapshot;
  navPages: {
    id: string;
    title: string;
    href: string;
    current?: boolean;
  }[];
  pageTitle: string;
  basePath: string;
  pageId: string;
  returnPath: string;
  creditHref?: string;
  services?: ClientLinkServiceRow[];
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="flex flex-1 flex-col items-center">
        <div className="w-full shrink-0">
          <LiveSiteCanvas
            sections={sections}
            snapshot={snapshot}
            basePath={basePath}
            navPages={navPages}
            pageTitle={pageTitle}
            pageId={pageId}
            returnPath={returnPath}
          />
        </div>
      </div>
      {services?.length ? <ClientLinkServices services={services} /> : null}
      {creditHref ? (
        <footer className="mt-16 min-[900px]:mt-24">
          <StudioloCredit href={creditHref} />
        </footer>
      ) : null}
    </div>
  );
}
