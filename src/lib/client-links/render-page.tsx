import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ClientRoomHome } from "@/components/client-rooms/client-room-home";
import { ClientLinkNoteBand } from "@/components/client-links/client-link-note-band";
import { PublicSiteRenderer } from "@/components/sites/public-site-renderer";
import type {
  ClientRoomDeliverableRow,
  ClientRoomFileRow,
  ClientRoomLinkRow,
  ClientRoomTodoRow,
} from "@/lib/client-rooms/types";
import { studioloCreditHref } from "@/lib/addresses";
import { applyPinnedProject } from "@/lib/client-links/pin";
import { maybeRecordClientLinkOpen } from "@/lib/client-links/count-open";
import { isClientLinkToken } from "@/lib/client-links/token";
import type { ClientLinkServiceRow } from "@/lib/client-links/types";
import { getPublicEnv } from "@/lib/env";
import {
  canonicalHostForLive,
  liveBasePath,
} from "@/lib/publish/live-metadata";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import {
  canonicalHref,
  livePublicMetadata,
  metadataBaseFor,
} from "@/lib/publish/live-public-page";
import {
  BASE_PATH_HEADER,
  CLIENT_HOST_HEADER,
  GATE_UNLOCKED_HEADER,
  resolveHostLookupKey,
  TENANT_HEADER,
} from "@/lib/publish/tenant-host";
import { isAppHost } from "@/lib/auth/routes";
import { resolveHost } from "@/lib/publish/host-map";
import { createAdminClient } from "@/lib/supabase/admin";

function publicPath(segments: string[] | undefined): string {
  if (!segments?.length) return "/";
  return `/${segments.join("/")}`;
}

async function requestContext(slug: string) {
  const requestHeaders = await headers();
  const env = getPublicEnv();
  const host = requestHeaders.get("host")?.split(":")[0]?.trim() ?? "";
  const hostIsApp = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });
  const clientHost = requestHeaders
    .get(CLIENT_HOST_HEADER)
    ?.split(":")[0]
    ?.trim();
  let tenant = requestHeaders.get(TENANT_HEADER) === "1";
  let resolvedSlug: string | null = null;
  let resolvedCanonical: string | null = null;
  if (clientHost) {
    const lookup = resolveHostLookupKey(clientHost, env);
    if (lookup) {
      const resolved = await resolveHost(lookup);
      if (resolved?.slug === slug) {
        tenant = true;
        resolvedSlug = resolved.slug;
        resolvedCanonical = resolved.canonicalHost;
      }
    }
  }
  const onAppHost = hostIsApp && !tenant;
  const middlewareBasePath = requestHeaders.get(BASE_PATH_HEADER);
  const basePath = tenant
    ? ""
    : (middlewareBasePath ?? liveBasePath(onAppHost, tenant, slug));
  return {
    requestHeaders,
    basePath,
    onAppHost,
    resolvedSlug,
    resolvedCanonical,
  };
}

export async function clientLinkMetadata(
  slug: string,
  token: string,
  pathSegments: string[] | undefined,
  unlockedProtected: boolean,
): Promise<Metadata> {
  if (!isClientLinkToken(token)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  const live = await getLiveSiteBySlug(slug);
  if (!live || (live.passwordEnabled && !unlockedProtected)) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  let connectedHost = live.canonicalHost;
  if (!connectedHost) {
    const admin = createAdminClient();
    const { data: domain } = await admin
      .from("domains")
      .select("hostname")
      .eq("site_id", live.siteId)
      .eq("status", "connected")
      .maybeSingle();
    connectedHost = domain?.hostname ?? null;
  }
  const base = await livePublicMetadata(slug, pathSegments, undefined);
  const path = publicPath(pathSegments);
  const ctx = await requestContext(slug);
  let canonicalHost = canonicalHostForLive(
    live,
    ctx.resolvedSlug,
    ctx.resolvedCanonical,
  );
  if (!canonicalHost && ctx.basePath === "" && connectedHost) {
    canonicalHost = connectedHost;
  }
  const metadataHost = connectedHost ?? canonicalHost;
  const metadataBase = metadataBaseFor(live, metadataHost);
  return {
    ...base,
    metadataBase,
    robots: { index: false, follow: false, nocache: true, noarchive: true },
    alternates: {
      canonical: canonicalHref(metadataBase, path),
    },
  };
}

export async function renderClientLinkPage({
  slug,
  token,
  pathSegments,
  unlockedProtected = false,
}: {
  slug: string;
  token: string;
  pathSegments: string[] | undefined;
  unlockedProtected?: boolean;
}) {
  noStore();
  if (!isClientLinkToken(token)) notFound();

  const live = await getLiveSiteBySlug(slug);
  if (!live) notFound();

  const requestHeaders = await headers();
  const gateUnlocked =
    unlockedProtected ||
    requestHeaders.get(GATE_UNLOCKED_HEADER) === "1" ||
    !live.passwordEnabled;
  if (live.passwordEnabled && !gateUnlocked) notFound();

  const admin = createAdminClient();
  const { data: link } = await admin
    .from("client_links")
    .select("*")
    .eq("site_id", live.siteId)
    .eq("token", token)
    .eq("active", true)
    .maybeSingle();
  if (!link) notFound();

  const { data: siteRow } = await admin
    .from("sites")
    .select("owner_id, name")
    .eq("id", live.siteId)
    .maybeSingle();
  const { data: ownerProfile } = siteRow?.owner_id
    ? await admin
        .from("profiles")
        .select("display_name")
        .eq("id", siteRow.owner_id)
        .maybeSingle()
    : { data: null };
  const ownerName =
    ownerProfile?.display_name?.trim() || siteRow?.name?.trim() || "Studio";

  const wanted = publicPath(pathSegments);
  let snapshot = live.snapshot;
  if (link.pinned_element_id) {
    snapshot = applyPinnedProject(snapshot, link.pinned_element_id);
  }
  const page = snapshot.pages.find((item) => item.path === wanted);
  if (!page) notFound();

  const ctx = await requestContext(slug);
  const clientBase = `${ctx.basePath}/c/${token}`.replace(/^\/\//, "/");
  const isHome = page.isHome && wanted === "/";

  await maybeRecordClientLinkOpen({
    linkId: link.id,
    siteId: live.siteId,
    ownerId: siteRow?.owner_id ?? "",
    passwordEnabled: live.passwordEnabled,
    unlocked: gateUnlocked,
  });

  const services = (
    link.show_prices ? link.services : []
  ) as ClientLinkServiceRow[];

  if (isHome) {
    const roomLink = link as unknown as ClientRoomLinkRow;
    const [todos, deliverables, files] = await Promise.all([
      admin
        .from("client_room_todos")
        .select("*")
        .eq("link_id", link.id)
        .order("position", { ascending: true })
        .then((r) => (r.data ?? []) as ClientRoomTodoRow[]),
      admin
        .from("client_room_deliverables")
        .select("*")
        .eq("link_id", link.id)
        .order("created_at", { ascending: false })
        .then((r) => (r.data ?? []) as ClientRoomDeliverableRow[]),
      admin
        .from("client_room_files")
        .select("*")
        .eq("link_id", link.id)
        .order("created_at", { ascending: false })
        .then((r) => (r.data ?? []) as ClientRoomFileRow[]),
    ]);
    const stage = (roomLink.stage ?? "pitch") as ClientRoomLinkRow["stage"];
    const roomHome = (
      <ClientRoomHome
        slug={slug}
        token={token}
        link={{
          ...roomLink,
          stage,
          services: (roomLink.services ??
            services) as ClientRoomLinkRow["services"],
        }}
        todos={todos}
        deliverables={deliverables}
        files={files}
        ownerName={ownerName}
        hasContentBelow={stage === "pitch"}
      />
    );
    if (stage === "pitch") {
      return (
        <>
          {roomHome}
          <PublicSiteRenderer
            snapshot={snapshot}
            pageId={page.id}
            basePath={clientBase}
            creditHref={studioloCreditHref(live.slug)}
            services={link.show_prices ? services : undefined}
          />
        </>
      );
    }
    return roomHome;
  }

  return (
    <>
      <ClientLinkNoteBand
        name={link.name}
        note={link.note}
        holdText={link.hold_text}
        holdUntil={link.hold_until}
      />
      <PublicSiteRenderer
        snapshot={snapshot}
        pageId={page.id}
        basePath={clientBase}
        creditHref={studioloCreditHref(live.slug)}
        services={undefined}
      />
    </>
  );
}
