import { ClientRoomShell } from "@/components/client-rooms/client-shell";
import { ActiveView } from "@/components/client-rooms/views/active-view";
import { DoneView } from "@/components/client-rooms/views/done-view";
import { PitchView } from "@/components/client-rooms/views/pitch-view";
import type {
  ClientRoomDeliverableRow,
  ClientRoomFileRow,
  ClientRoomLinkRow,
  ClientRoomTodoRow,
} from "@/lib/client-rooms/types";

export function ClientRoomHome({
  slug,
  token,
  link,
  todos,
  deliverables,
  files,
  ownerName,
  hasContentBelow = false,
}: {
  slug: string;
  token: string;
  link: ClientRoomLinkRow;
  todos: ClientRoomTodoRow[];
  deliverables: ClientRoomDeliverableRow[];
  files: ClientRoomFileRow[];
  ownerName: string;
  hasContentBelow?: boolean;
}) {
  const current = deliverables.find((d) => d.is_current) ?? null;

  return (
    <ClientRoomShell slug={slug} link={link} hasContentBelow={hasContentBelow}>
      {link.stage === "pitch" ? (
        <PitchView link={link} token={token} slug={slug} />
      ) : link.stage === "active" ? (
        <ActiveView
          link={link}
          token={token}
          slug={slug}
          todos={todos}
          current={current}
          files={files}
          ownerName={ownerName}
        />
      ) : (
        <DoneView
          link={link}
          token={token}
          slug={slug}
          handover={files.filter((f) => f.kind === "handover")}
          ownerName={ownerName}
        />
      )}
    </ClientRoomShell>
  );
}
