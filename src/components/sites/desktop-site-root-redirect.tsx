"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** On wide viewports, /sites/[id] opens the editor instead of the phone companion preview. */
export function DesktopSiteRootRedirect({
  siteId,
  homePageId,
}: {
  siteId: string;
  homePageId: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const query = window.matchMedia("(min-width: 900px)");
    const go = () => {
      if (query.matches) {
        router.replace(`/sites/${siteId}/editor/${homePageId}`);
      }
    };
    go();
    query.addEventListener("change", go);
    return () => query.removeEventListener("change", go);
  }, [router, siteId, homePageId]);
  return null;
}