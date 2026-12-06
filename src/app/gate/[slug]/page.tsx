import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PasswordGate } from "@/components/sites/password-gate";
import { studioloCreditHref } from "@/lib/addresses";
import { resolveSiteGate } from "@/lib/publish/gate-state";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { sanitizeGateNext } from "@/lib/publish/gate-next";
import {
  GATE_REWRITE_HEADER,
  GATE_UNLOCKED_HEADER,
} from "@/lib/publish/tenant-host";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const live = await getLiveSiteBySlug(slug);
  const gate = live ? await resolveSiteGate(live.siteId, slug) : null;
  if (!live || !gate?.passwordEnabled) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  return {
    title: live.snapshot.name,
    robots: { index: false, follow: false },
  };
}

export default async function GatePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const live = await getLiveSiteBySlug(slug);
  if (!live) notFound();
  const gate = await resolveSiteGate(live.siteId, slug);
  if (!gate.passwordEnabled) notFound();
  const requestHeaders = await headers();
  const query = (await searchParams) ?? {};
  const gateRewrite =
    query._gate === "1" || requestHeaders.get(GATE_REWRITE_HEADER) === "1";
  if (!gateRewrite || requestHeaders.get(GATE_UNLOCKED_HEADER) === "1") {
    notFound();
  }
  const nextRaw = typeof query.next === "string" ? query.next : "/";
  const nextPath = sanitizeGateNext(nextRaw);
  return (
    <PasswordGate
      siteName={live.snapshot.name}
      slug={slug}
      nextPath={nextPath}
      creditHref={studioloCreditHref(slug)}
    />
  );
}
