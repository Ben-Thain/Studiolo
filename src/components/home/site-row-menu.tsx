"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { duplicateSite } from "@/app/(app)/sites/actions";
import { DeleteSiteDialog } from "@/components/sites/delete-site-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { HOME_COPY } from "@/lib/home/copy";
import { SITES_COPY } from "@/lib/sites/copy";
import { shareOrCopyUrl } from "@/lib/share";

/**
 * The row ⋯ menu (d-sites.png): Duplicate, View live (only when Live),
 * divider, Delete.
 */
export function SiteRowMenu({
  siteId,
  name,
  live,
  url,
  hasDomain,
  onDeleteComplete,
}: {
  siteId: string;
  name: string;
  live: boolean;
  url: string;
  hasDomain: boolean;
  onDeleteComplete?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const menuLabel = HOME_COPY.menu.label(name);

  async function duplicate() {
    if (busy) return;
    setBusy(true);
    const result = await duplicateSite(siteId).catch(() => ({
      ok: false as const,
      error: SITES_COPY.duplicateFailed(name),
    }));
    setBusy(false);
    if (!result.ok) {
      toast({ message: result.error, region: "home" });
      router.refresh();
      return;
    }
    toast({
      message: result.message,
      region: "home",
      action: {
        label: SITES_COPY.openEditor,
        onClick: () => router.push(`/sites/${result.siteId}`),
      },
    });
    router.push(`/sites?highlight=${result.siteId}`, { scroll: false });
  }

  return (
    <>
      <Menu
        align="end"
        trigger={
          <IconButton
            label={menuLabel}
            size="desktop"
            className="icon-row-action size-8 rounded-md border-0 bg-transparent text-ink-2 hover:bg-[#F4F4F4]"
            aria-busy={busy || undefined}
            data-site-menu={siteId}
          >
            <Icon name="ellipsis" size={16} />
          </IconButton>
        }
        items={[
          {
            id: "editor",
            label: SITES_COPY.openEditor,
            icon: <Icon name="pencil" size={16} />,
            onSelect: () => router.push(`/sites/${siteId}`),
          },
          {
            id: "clients",
            label: SITES_COPY.nav.clients,
            icon: <Icon name="mail" size={16} />,
            onSelect: () => router.push(`/sites/${siteId}/clients`),
          },
          {
            id: "settings",
            label: SITES_COPY.nav.settings,
            icon: <Icon name="gear" size={16} />,
            onSelect: () => router.push(`/sites/${siteId}/settings`),
          },
          { type: "separator", id: "sep-nav" },
          {
            id: "duplicate",
            label: HOME_COPY.menu.duplicate,
            icon: <Icon name="duplicate" size={16} />,
            disabled: busy,
            onSelect: duplicate,
          },
          ...(live
            ? [
                {
                  id: "share",
                  label:
                    typeof navigator !== "undefined" &&
                    typeof navigator.share === "function"
                      ? "Share link"
                      : SITES_COPY.copyLink,
                  icon: <Icon name="copy" size={16} />,
                  onSelect: () => {
                    void shareOrCopyUrl({ title: name, url }).then((result) => {
                      if (result === "copied") {
                        toast({ message: "Link copied", region: "home" });
                      }
                    });
                  },
                },
                {
                  id: "view-live",
                  label: HOME_COPY.menu.viewLive,
                  icon: <Icon name="external" size={16} />,
                  onSelect: () => {
                    window.open(url, "_blank", "noopener");
                  },
                },
              ]
            : []),
          { type: "separator", id: "sep" },
          {
            id: "delete",
            label: HOME_COPY.menu.delete,
            icon: <Icon name="trash" size={16} />,
            destructive: true,
            disabled: busy,
            onSelect: () => setDeleteOpen(true),
          },
        ]}
      />
      <DeleteSiteDialog
        siteId={siteId}
        name={name}
        hasDomain={hasDomain}
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        returnFocus={() =>
          document.querySelector<HTMLElement>(`[data-site-menu="${siteId}"]`) ??
          undefined
        }
        onDeleted={() => onDeleteComplete?.()}
      />
    </>
  );
}
