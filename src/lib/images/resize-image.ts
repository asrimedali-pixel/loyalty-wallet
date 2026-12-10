/**
 * Runs in the BROWSER: shrinks a picked photo/logo to at most 512x512 PNG
 * before upload. Phone photos are often 3-8 MB; this makes them ~100-500 KB,
 * keeps transparency, and makes uploads fast on mobile data.
 */

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
/** Bigger originals are refused before even trying (they would be slow to process). */
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;

export type ImageCheckError = "logoType" | "logoTooBig";

export function checkImageFile(file: File): ImageCheckError | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return "logoType";
  if (file.size > MAX_ORIGINAL_BYTES) return "logoTooBig";
  return null;
}

export async function resizeImageToPng(file: File, maxSize = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas not supported");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create PNG"))),
      "image/png",
    );
  });
}
