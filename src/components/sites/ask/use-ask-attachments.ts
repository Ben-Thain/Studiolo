"use client";

import { useCallback, useRef, useState } from "react";
import {
  confirmAssetUpload,
  createAssetUpload,
} from "@/app/(app)/sites/[siteId]/actions/assets";
import {
  askAttachmentErrorMessage,
  type AskAttachmentErrorCode,
} from "@/lib/ask/copy";
import { ASK_MAX_PHOTOS, ASK_PHOTO_MAX_BYTES } from "@/lib/ask/constants";
import {
  PHOTO_TOO_LARGE,
  UNSUPPORTED_PHOTO,
  prepareImage,
} from "@/lib/images/prepare";
import { uploadWithProgress } from "./ask-upload";

export type AskAttachmentState = "uploading" | "ready" | "failed";

export type AskAttachmentItem = {
  ref: string;
  uploadId: string;
  assetId: string;
  previewUrl: string;
  state: AskAttachmentState;
  progress: number;
  errorCode?: AskAttachmentErrorCode;
  fromLibrary?: boolean;
};

function nextRef(items: AskAttachmentItem[]): string | null {
  if (items.length >= ASK_MAX_PHOTOS) return null;
  const used = new Set(items.map((item) => item.ref));
  for (let i = 1; i <= ASK_MAX_PHOTOS; i += 1) {
    const ref = `att${i}`;
    if (!used.has(ref)) return ref;
  }
  return null;
}

export function useAskAttachments(siteId: string) {
  const [items, setItems] = useState<AskAttachmentItem[]>([]);
  const [bannerError, setBannerError] = useState<AskAttachmentErrorCode | null>(
    null,
  );
  const removedUploadIds = useRef(new Set<string>());

  const updateByUploadId = useCallback(
    (
      uploadId: string,
      patch: (row: AskAttachmentItem) => AskAttachmentItem,
    ) => {
      setItems((prev) => {
        const index = prev.findIndex((row) => row.uploadId === uploadId);
        if (index < 0) return prev;
        const copy = [...prev];
        copy[index] = patch(copy[index]!);
        return copy;
      });
    },
    [],
  );

  const clear = useCallback(() => {
    setItems((prev) => {
      for (const item of prev) {
        removedUploadIds.current.add(item.uploadId);
        if (!item.fromLibrary) URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
    setBannerError(null);
  }, []);

  const uploadOne = useCallback(
    async (uploadId: string, ref: string, file: File) => {
      if (removedUploadIds.current.has(uploadId)) return;
      updateByUploadId(uploadId, (row) => ({
        ...row,
        state: "uploading",
        progress: 0,
        errorCode: undefined,
      }));
      try {
        const prepared = await prepareImage(file);
        if (prepared.bytes > ASK_PHOTO_MAX_BYTES) {
          throw new Error("too_large");
        }
        const ticket = await createAssetUpload(siteId);
        if (!ticket.ok) throw new Error("upload_failed");
        await uploadWithProgress(ticket.signedUrl, prepared.blob, (pct) => {
          if (removedUploadIds.current.has(uploadId)) return;
          updateByUploadId(uploadId, (row) => ({ ...row, progress: pct }));
        });
        if (removedUploadIds.current.has(uploadId)) return;
        const confirmed = await confirmAssetUpload({
          siteId,
          assetId: ticket.assetId,
          bytes: prepared.bytes,
        });
        if (!confirmed.ok) throw new Error("upload_failed");
        if (removedUploadIds.current.has(uploadId)) return;
        updateByUploadId(uploadId, (row) => ({
          ...row,
          assetId: ticket.assetId,
          state: "ready",
          progress: 100,
          errorCode: undefined,
        }));
      } catch (error) {
        if (removedUploadIds.current.has(uploadId)) return;
        const code: AskAttachmentErrorCode =
          error instanceof Error && error.message === "too_large"
            ? "too_large"
            : error instanceof Error && error.message === PHOTO_TOO_LARGE
              ? "too_large"
              : error instanceof Error && error.message === UNSUPPORTED_PHOTO
                ? "wrong_type"
                : "upload_failed";
        updateByUploadId(uploadId, (row) => ({
          ...row,
          state: "failed",
          errorCode: code,
        }));
        setBannerError(code);
      }
    },
    [siteId, updateByUploadId],
  );

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setBannerError(null);
      const list = [...files];
      let working = [...items];
      if (working.length + list.length > ASK_MAX_PHOTOS) {
        setBannerError("too_many");
        return;
      }
      const newRows: AskAttachmentItem[] = [];
      for (const file of list) {
        const ref = nextRef(working);
        if (!ref) {
          setBannerError("too_many");
          return;
        }
        try {
          const prepared = await prepareImage(file);
          if (prepared.bytes > ASK_PHOTO_MAX_BYTES) {
            setBannerError("too_large");
            return;
          }
          const previewUrl = URL.createObjectURL(prepared.blob);
          const uploadId = crypto.randomUUID();
          const row: AskAttachmentItem = {
            ref,
            uploadId,
            assetId: crypto.randomUUID(),
            previewUrl,
            state: "uploading",
            progress: 0,
          };
          newRows.push(row);
          working = [...working, row];
        } catch (error) {
          if (
            error instanceof Error &&
            (error.message === UNSUPPORTED_PHOTO || error.message === PHOTO_TOO_LARGE)
          ) {
            setBannerError(
              error.message === PHOTO_TOO_LARGE ? "too_large" : "wrong_type",
            );
          } else {
            setBannerError("upload_failed");
          }
          return;
        }
      }
      setItems((prev) => [...prev, ...newRows]);
      for (let i = 0; i < list.length; i += 1) {
        const row = newRows[i]!;
        await uploadOne(row.uploadId, row.ref, list[i]!);
      }
    },
    [items, uploadOne],
  );

  const addFromLibrary = useCallback(
    (assetId: string, previewUrl: string) => {
      setBannerError(null);
      setItems((prev) => {
        if (prev.length >= ASK_MAX_PHOTOS) {
          setBannerError("too_many");
          return prev;
        }
        const ref = nextRef(prev);
        if (!ref) {
          setBannerError("too_many");
          return prev;
        }
        return [
          ...prev,
          {
            ref,
            uploadId: crypto.randomUUID(),
            assetId,
            previewUrl,
            state: "ready",
            progress: 100,
            fromLibrary: true,
          },
        ];
      });
    },
    [],
  );

  const removeAt = useCallback((index: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      if (removed) {
        removedUploadIds.current.add(removed.uploadId);
        if (!removed.fromLibrary) {
          URL.revokeObjectURL(removed.previewUrl);
        }
      }
      return copy;
    });
    setBannerError(null);
  }, []);

  const retryAt = useCallback(
    (index: number, file: File) => {
      const row = items[index];
      if (!row) return;
      removedUploadIds.current.delete(row.uploadId);
      void uploadOne(row.uploadId, row.ref, file);
    },
    [items, uploadOne],
  );

  const attachmentPayload = items
    .filter((item) => item.state === "ready")
    .map(({ ref, assetId }) => ({ ref, assetId }));

  const allReady =
    items.length > 0 && items.every((item) => item.state === "ready");
  const isUploading = items.some((item) => item.state === "uploading");

  return {
    items,
    bannerError,
    bannerErrorMessage: bannerError
      ? askAttachmentErrorMessage(bannerError)
      : null,
    addFiles,
    addFromLibrary,
    removeAt,
    retryAt,
    clear,
    attachmentPayload,
    canAdd: items.length < ASK_MAX_PHOTOS,
    allReady,
    isUploading,
  };
}