import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

import type { Database } from "@/lib/supabase/database.types";

/**
 * Runs on the SERVER: checks an uploaded logo and stores it in Supabase Storage.
 * Even though the browser already resized it, we never trust a file from the
 * internet: it is decoded and re-saved as a clean PNG (this also removes hidden
 * data such as a photo's GPS location).
 */

export const LOGO_BUCKET = "logos";
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ACCEPTED_FORMATS = ["png", "jpeg", "webp"];

export type LogoResult = { ok: true; png: Buffer } | { ok: false; error: "logoTooBig" | "logoType" };

export async function normalizeLogo(file: File): Promise<LogoResult> {
  if (file.size > MAX_LOGO_BYTES) return { ok: false, error: "logoTooBig" };
  if (!ACCEPTED_TYPES.includes(file.type)) return { ok: false, error: "logoType" };

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const { format } = await sharp(input).metadata();
    if (!format || !ACCEPTED_FORMATS.includes(format)) return { ok: false, error: "logoType" };

    const png = await sharp(input)
      .rotate() // respect the phone's orientation
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return { ok: true, png };
  } catch {
    return { ok: false, error: "logoType" };
  }
}

/** Saves the logo under logos/{merchantId}/ and returns its public address. */
export async function uploadLogo(
  supabase: SupabaseClient<Database>,
  merchantId: string,
  png: Buffer,
): Promise<string | null> {
  // A new file name each time, so phones never show an old cached logo.
  const path = `${merchantId}/logo-${Date.now()}.png`;
  const { error } = await supabase.storage.from(LOGO_BUCKET).upload(path, png, {
    contentType: "image/png",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("Logo upload failed:", error.message);
    return null;
  }
  return supabase.storage.from(LOGO_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** "https://x.supabase.co/storage/v1/object/public/logos/abc/logo-1.png" -> "abc/logo-1.png" */
export function logoPathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${LOGO_BUCKET}/`;
  const index = url.indexOf(marker);
  return index === -1 ? null : decodeURIComponent(url.slice(index + marker.length));
}

/** Deletes a previous logo file. Failure is harmless (only wastes a little space). */
export async function deleteLogo(supabase: SupabaseClient<Database>, url: string | null) {
  const path = url ? logoPathFromUrl(url) : null;
  if (!path) return;
  const { error } = await supabase.storage.from(LOGO_BUCKET).remove([path]);
  if (error) console.warn("Old logo not deleted:", error.message);
}
