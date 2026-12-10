import QRCode from "qrcode";

import { getPublicCard } from "@/lib/data/public-card";
import { getSiteUrl, publicPageUrl } from "@/lib/env";

/**
 * The business's QR code as an image file, to print or use in a design:
 *   /api/qr/{slug}?format=png   (default, 1024 x 1024)
 *   /api/qr/{slug}?format=svg   (sharp at any size)
 */
export async function GET(request: Request, context: RouteContext<"/api/qr/[slug]">) {
  const { slug } = await context.params;
  const card = await getPublicCard(slug);
  if (!card) return new Response("Not found", { status: 404 });

  const url = publicPageUrl(getSiteUrl(), card.slug, card.default_locale);
  const format = new URL(request.url).searchParams.get("format") === "svg" ? "svg" : "png";
  const options = { errorCorrectionLevel: "M" as const, margin: 2 };
  const headers = {
    "Content-Disposition": `attachment; filename="qr-${card.slug}.${format}"`,
    "Cache-Control": "no-store",
  };

  if (format === "svg") {
    const svg = await QRCode.toString(url, { ...options, type: "svg" });
    return new Response(svg, { headers: { ...headers, "Content-Type": "image/svg+xml" } });
  }
  const png = await QRCode.toBuffer(url, { ...options, width: 1024 });
  return new Response(new Uint8Array(png), { headers: { ...headers, "Content-Type": "image/png" } });
}
