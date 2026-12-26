import "server-only";

import sharp from "sharp";
import { ASK_LOW_RES_EDGE, ASK_PHOTO_MAX_BYTES } from "./constants";

export type PreparedAskPhoto = {
  mime: "image/webp" | "image/jpeg";
  base64: string;
  bytes: number;
};

/** Resize an attachment for the model (att1–att4). */
export async function prepareAskPhoto(
  bytes: Uint8Array,
  _contentType: string | null,
): Promise<PreparedAskPhoto> {
  let pipeline = sharp(Buffer.from(bytes), { failOn: "none" }).rotate();
  const meta = await pipeline.metadata();
  const width = meta.width ?? ASK_LOW_RES_EDGE;
  const height = meta.height ?? ASK_LOW_RES_EDGE;
  const scale = Math.min(
    1,
    ASK_LOW_RES_EDGE / Math.max(width, height, 1),
  );
  if (scale < 1) {
    pipeline = pipeline.resize({
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      fit: "inside",
    });
  }

  const tryWebp = await pipeline.clone().webp({ quality: 72 }).toBuffer();
  const blob =
    tryWebp.length <= ASK_PHOTO_MAX_BYTES
      ? tryWebp
      : await pipeline.jpeg({ quality: 72 }).toBuffer();

  if (blob.length > ASK_PHOTO_MAX_BYTES) {
    throw new Error("photo_too_large");
  }

  const mime = blob === tryWebp ? "image/webp" : "image/jpeg";
  return {
    mime,
    base64: blob.toString("base64"),
    bytes: blob.length,
  };
}