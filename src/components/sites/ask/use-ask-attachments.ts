"use client";

import { useCallback, useState } from "react";
import { prepareImage } from "@/lib/images/prepare";
import {
  ASK_MAX_PHOTOS,
  ASK_PHOTO_MAX_BYTES,
} from "@/lib/ask/constants";

export type AskAttachmentDraft = {
  alias: string;
  assetId: string;
  blob: Blob;
  previewUrl: string;
};

export type AskAttachmentError =
  | "tooManyPhotos"
  | "photoTooLarge"
  | "badRequest";

export function useAskAttachments(_siteId: string) {
  const [items, setItems] = useState<AskAttachmentDraft[]>([]);
  const [error, setError] = useState<AskAttachmentError | null>(null);

  const clear = useCallback(() => {
    setItems((prev) => {
      for (const item of prev) URL.revokeObjectURL(item.previewUrl);
      return [];
    });
    setError(null);
  }, []);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      const list = [...files];
      if (items.length + list.length > ASK_MAX_PHOTOS) {
        setError("tooManyPhotos");
        return;
      }
      const next = [...items];
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i]!;
        try {
          const prepared = await prepareImage(file);
          if (prepared.bytes > ASK_PHOTO_MAX_BYTES) {
            setError("photoTooLarge");
            return;
          }
          const alias = `att${next.length + 1}`;
          const assetId = crypto.randomUUID();
          const previewUrl = URL.createObjectURL(prepared.blob);
          next.push({
            alias,
            assetId,
            blob: prepared.blob,
            previewUrl,
          });
        } catch {
          setError("badRequest");
          return;
        }
      }
      setItems(next);
    },
    [items],
  );

  const removeAt = useCallback((index: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy.map((item, i) => ({ ...item, alias: `att${i + 1}` }));
    });
  }, []);

  const attachmentPayload = items.map(({ alias, assetId }) => ({
    alias,
    assetId,
  }));

  return {
    items,
    error,
    addFiles,
    removeAt,
    clear,
    attachmentPayload,
    canAdd: items.length < ASK_MAX_PHOTOS,
  };
}