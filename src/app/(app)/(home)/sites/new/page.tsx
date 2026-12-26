import type { Metadata } from "next";
import { NewSiteWorkspace } from "@/components/sites/new-site-workspace";
import { studioloAddressParts } from "@/lib/addresses";
import { countRestorableSites } from "@/lib/home/data";

export const metadata: Metadata = { title: "New site · Studiolo" };

export default async function NewSitePage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; name?: string; focus?: string }>;
}) {
  const [parts, restorableCount, params] = await Promise.all([
    studioloAddressParts(),
    countRestorableSites(),
    searchParams,
  ]);
  return (
    <NewSiteWorkspace
      parts={parts}
      restorableCount={restorableCount}
      initialTemplate={params.template}
      initialName={params.name}
      focusName={params.focus === "name"}
    />
  );
}