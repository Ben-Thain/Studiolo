import { LiveSiteCanvas } from "@/components/sites/live-site-canvas";
import { StudioloCredit } from "@/components/ui/credit";
import type { SiteSnapshot } from "@/lib/publish/types";
import type { CanvasSection } from "@/lib/sites/data";

export function PublicSiteView({
  sections,
  snapshot,
  navPages,
  pageTitle,
  basePath,
  creditHref,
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
  creditHref?: string;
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
          />
        </div>
      </div>
      {creditHref ? (
        <footer>
          <StudioloCredit href={creditHref} />
        </footer>
      ) : null}
    </div>
  );
}
