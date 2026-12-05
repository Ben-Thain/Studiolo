import sharp from "sharp";

export async function transformPublishedAsset(
  input: Buffer,
  width: number,
  quality: number,
  accept: string | null,
): Promise<{ body: Buffer; contentType: string }> {
  const acceptLower = (accept ?? "").toLowerCase();
  const preferWebp = acceptLower.includes("image/webp");

  const pipeline = sharp(input).rotate().resize(width, undefined, {
    withoutEnlargement: true,
  });
  if (preferWebp) {
    const body = await pipeline.webp({ quality }).toBuffer();
    return { body, contentType: "image/webp" };
  }
  const body = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
  return { body, contentType: "image/jpeg" };
}
