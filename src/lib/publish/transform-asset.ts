import sharp from "sharp";
import { allowedImageWidth } from "@/lib/publish/image-widths";

export async function transformPublishedAsset(
  input: Buffer,
  wParam: string | null,
  qParam: string | null,
  accept: string | null,
): Promise<{ body: Buffer; contentType: string } | null> {
  if (!wParam) return null;
  const width = allowedImageWidth(Number(wParam));
  const quality = Math.min(
    100,
    Math.max(1, Number(qParam ?? 75) || 75),
  );
  const acceptLower = (accept ?? "").toLowerCase();
  const preferAvif = acceptLower.includes("image/avif");
  const preferWebp = !preferAvif && acceptLower.includes("image/webp");

  let pipeline = sharp(input).rotate().resize(width, undefined, {
    withoutEnlargement: true,
  });
  if (preferAvif) {
    const body = await pipeline.avif({ quality }).toBuffer();
    return { body, contentType: "image/avif" };
  }
  if (preferWebp) {
    const body = await pipeline.webp({ quality }).toBuffer();
    return { body, contentType: "image/webp" };
  }
  const body = await pipeline.jpeg({ quality }).toBuffer();
  return { body, contentType: "image/jpeg" };
}