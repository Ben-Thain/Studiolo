"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ASK_COPY } from "@/lib/ask/copy";
import { cn } from "@/lib/utils";
import type { EditorDoc } from "@/editor/types";

type AskAssetPickerProps = {
  open: boolean;
  onClose: () => void;
  doc: EditorDoc;
  onPick: (assetId: string, previewUrl: string) => void;
};

export function AskAssetPicker({
  open,
  onClose,
  doc,
  onPick,
}: AskAssetPickerProps) {
  const entries = Object.entries(doc.assets ?? {}).filter(
    ([, asset]) => asset.readUrl,
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={ASK_COPY.libraryTitle}
      panelClassName="max-w-[520px]"
      actions={
        <Button variant="secondary" size="desktop" type="button" onClick={onClose}>
          {ASK_COPY.close}
        </Button>
      }
    >
      {entries.length === 0 ? (
        <p className="mt-4 text-sm leading-5 text-ink-3">{ASK_COPY.libraryEmpty}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {entries.map(([assetId, asset]) => {
            const url = asset.readUrl ?? "";
            return (
            <li key={assetId}>
              <button
                type="button"
                className={cn(
                  "relative aspect-square w-full overflow-hidden rounded-control border border-line",
                  "hover:ring-2 hover:ring-ink/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                )}
                onClick={() => {
                  if (!url) return;
                  onPick(assetId, url);
                  onClose();
                }}
              >
                <Image
                  src={url}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="120px"
                />
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}