import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProClientsShell } from "@/components/sites/pro-clients-shell";
import {
  listRoomsForSite,
  loadRoomWorkspace,
} from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { markRoomMessagesRead } from "@/app/(app)/sites/[siteId]/actions/room-messages";
import { isResendConfigured } from "@/lib/email/resend-config";
import { getSite } from "@/lib/sites/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ siteId: string; linkId: string }>;
}): Promise<Metadata> {
  const { siteId, linkId } = await params;
  const workspace = await loadRoomWorkspace(siteId, linkId);
  if (!workspace) return { title: "Room · Studiolo" };
  return { title: `${workspace.link.name} · Studiolo` };
}

export default async function ClientRoomPage({
  params,
}: {
  params: Promise<{ siteId: string; linkId: string }>;
}) {
  const { siteId, linkId } = await params;
  const site = await getSite(siteId);
  const [workspace, rooms] = await Promise.all([
    loadRoomWorkspace(siteId, linkId),
    listRoomsForSite(siteId),
  ]);
  if (!workspace) notFound();
  await markRoomMessagesRead(siteId, linkId, { revalidate: false });
  return (
    <ProClientsShell
      siteId={siteId}
      siteName={site.name}
      siteLive={site.status === "live"}
      linkId={linkId}
      rooms={rooms}
      workspace={workspace}
      emailConfigured={isResendConfigured()}
    />
  );
}