"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  deleteClientLink,
  setClientLinkActive,
} from "@/app/(app)/sites/[siteId]/actions/client-links";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { openedLine, extrasLine } from "@/lib/client-links/copy-lines";
import { CLIENT_COPY } from "@/lib/sites/copy";
import {
  ClientLinkFormDialog,
  type ClientLinkFormInitial,
} from "./client-link-form-dialog";

export type ClientLinkListRow = {
  id: string;
  name: string;
  token: string;
  url: string;
  note: string | null;
  active: boolean;
  opens_count: number;
  last_opened_at: string | null;
  show_prices: boolean;
  pinned_label: string | null;
  pinned_element_id: string | null;
  hold_text: string | null;
  hold_until: string | null;
  services: { name: string; line?: string; price: number }[];
};

function rowToInitial(row: ClientLinkListRow): ClientLinkFormInitial {
  return {
    id: row.id,
    name: row.name,
    note: row.note,
    pinned_element_id: row.pinned_element_id,
    show_prices: row.show_prices,
    hold_text: row.hold_text,
    hold_until: row.hold_until,
    services: row.services,
  };
}

export function ClientLinksManager({
  siteId,
  siteName,
  siteLive,
  links,
  trigger,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
  links: ClientLinkListRow[];
  trigger: "header" | "list" | "publish";
  /** Phone publish sheet passes the muted hint variant. */
  makeLinkHint?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<ClientLinkListRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<ClientLinkListRow | null>(null);
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  function refresh() {
    router.refresh();
  }

  function openCreate() {
    setEditRow(null);
    setCreateOpen(true);
  }

  if (trigger === "header") {
    return (
      <>
        <Button
          type="button"
          size="sm"
          disabled={!siteLive}
          onClick={openCreate}
        >
          + {CLIENT_COPY.newLink}
        </Button>
        <ClientLinkFormDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          siteId={siteId}
          siteName={siteName}
          mode="create"
          onSaved={refresh}
        />
      </>
    );
  }

  if (trigger === "publish") {
    if (!siteLive) return null;
    const active = links.filter((l) => l.active).length;
    return (
      <PublishClientLinksSection>
        <button
          type="button"
          className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-sm leading-5 text-ink hover:bg-fill-hover"
          onClick={openCreate}
        >
          <span>
            {CLIENT_COPY.makeLink}
            <span className="mt-1 block text-xs leading-4 text-ink-3">
              {CLIENT_COPY.makeLinkHint}
            </span>
          </span>
          <Icon name="chevron-right" size={16} className="text-ink-2" />
        </button>
        {links.length > 0 ? (
          <Link
            href={`/sites/${siteId}/settings/client-links`}
            className="flex h-10 items-center justify-between border-t border-line px-4 text-sm text-ink-2 hover:bg-fill-hover"
          >
            <span>{CLIENT_COPY.clientLinks}</span>
            <span className="inline-flex items-center gap-2 text-ink-3 tabular-nums">
              {CLIENT_COPY.activeCount(active)}
              <Icon name="chevron-right" size={16} />
            </span>
          </Link>
        ) : null}
        <ClientLinkFormDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          siteId={siteId}
          siteName={siteName}
          mode="create"
          onSaved={refresh}
        />
      </PublishClientLinksSection>
    );
  }

  if (!links.length) {
    return (
      <div className="border-t border-line px-0 py-6">
        <p className="text-sm leading-5 font-medium text-ink">
          {CLIENT_COPY.emptyTitle}
        </p>
        <p className="mt-1 max-w-[520px] text-sm leading-5 text-ink-3">
          {CLIENT_COPY.emptyBody}
        </p>
        <Button
          type="button"
          className="mt-5"
          disabled={!siteLive}
          onClick={openCreate}
        >
          + {CLIENT_COPY.makeLinkButton}
        </Button>
        <p className="mt-4 text-xs leading-4 text-ink-3">
          {CLIENT_COPY.privacy}
        </p>
        <ClientLinkFormDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          siteId={siteId}
          siteName={siteName}
          mode="create"
          onSaved={refresh}
        />
      </div>
    );
  }

  return (
    <>
      <table className="w-full max-w-[944px] border-collapse">
        <thead>
          <tr className="h-10 border-b border-line text-left text-xs leading-4 text-ink-3">
            <th className="font-normal">{CLIENT_COPY.columnFor}</th>
            <th className="w-[232px] font-normal">
              {CLIENT_COPY.columnOpened}
            </th>
            <th className="w-[128px] text-right font-normal" />
          </tr>
        </thead>
        <tbody>
          {links.map((link) => (
            <tr key={link.id} className="border-b border-line">
              <td className="py-3 pr-4 align-top">
                <p
                  className={`text-sm leading-5 font-medium ${link.active ? "text-ink" : "text-ink-3"}`}
                >
                  {link.name}
                </p>
                <p className="mt-1 text-xs leading-4 text-ink-3">
                  {extrasLine(link, today)}
                </p>
              </td>
              <td
                className={`py-3 text-sm tabular-nums ${link.active ? "text-ink-2" : "text-ink-3"}`}
              >
                {openedLine(link.opens_count, link.last_opened_at)}
              </td>
              <td className="py-3 text-right align-top">
                <div className="inline-flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!link.active}
                    onClick={async () => {
                      await navigator.clipboard.writeText(link.url);
                      toast({
                        message: CLIENT_COPY.linkCopied,
                        region: "site",
                      });
                    }}
                  >
                    <Icon name="copy" size={14} />
                    Copy
                  </Button>
                  <Menu
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`More actions for ${link.name}`}
                      >
                        <Icon name="ellipsis" size={16} />
                      </Button>
                    }
                    items={[
                      {
                        id: "edit",
                        label: CLIENT_COPY.edit,
                        onSelect: () => setEditRow(link),
                      },
                      {
                        id: "toggle",
                        label: link.active
                          ? CLIENT_COPY.turnOff
                          : CLIENT_COPY.turnOn,
                        onSelect: async () => {
                          const result = await setClientLinkActive(
                            siteId,
                            link.id,
                            !link.active,
                          );
                          if (!result.ok) {
                            toast({
                              message: CLIENT_COPY.saveFailed,
                              region: "site",
                            });
                            return;
                          }
                          toast({
                            message: link.active
                              ? CLIENT_COPY.turnedOffToast
                              : CLIENT_COPY.turnedOn,
                            region: "site",
                          });
                          refresh();
                        },
                      },
                      ...(!link.active
                        ? [
                            {
                              id: "delete",
                              label: CLIENT_COPY.delete,
                              destructive: true,
                              onSelect: () => setDeleteRow(link),
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs leading-4 text-ink-3">{CLIENT_COPY.privacy}</p>
      <ClientLinkFormDialog
        open={!!editRow}
        onClose={() => setEditRow(null)}
        siteId={siteId}
        siteName={siteName}
        mode="edit"
        initial={editRow ? rowToInitial(editRow) : undefined}
        onSaved={refresh}
      />
      <Dialog
        open={!!deleteRow}
        onClose={() => setDeleteRow(null)}
        title={CLIENT_COPY.deleteTitle}
        lead={CLIENT_COPY.deleteBody}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeleteRow(null)}
            >
              {CLIENT_COPY.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={async () => {
                if (!deleteRow) return;
                const result = await deleteClientLink(siteId, deleteRow.id);
                if (!result.ok) {
                  toast({ message: CLIENT_COPY.saveFailed, region: "site" });
                  return;
                }
                toast({ message: CLIENT_COPY.linkDeleted, region: "site" });
                setDeleteRow(null);
                refresh();
              }}
            >
              {CLIENT_COPY.delete}
            </Button>
          </>
        }
      />
    </>
  );
}

function PublishClientLinksSection({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="border-t border-line">{children}</div>;
}
