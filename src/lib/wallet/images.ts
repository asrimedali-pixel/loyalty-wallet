import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import { cardColors, mixColors } from "@/lib/colors";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";

/**
 * Pictures inside the wallet cards, drawn on the server:
 *  - the stamp strip (the row(s) of circles that fill up with each visit),
 *  - the small icon (shown in notifications),
 *  - the business logo, resized for the card.
 * Only shapes are drawn (no text), so no font is needed on the server.
 */

/** 1 row up to 7 stamps, otherwise 2 rows (10 stamps = 2 rows of 5). */
export function stampLayout(total: number) {
  const rows = total <= 7 ? 1 : 2;
  return { rows, columns: Math.ceil(total / rows) };
}

function checkMark(cx: number, cy: number, r: number, color: string) {
  const points = [
    [cx - 0.38 * r, cy + 0.02 * r],
    [cx - 0.1 * r, cy + 0.3 * r],
    [cx + 0.4 * r, cy - 0.3 * r],
  ]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${(0.18 * r).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function gift(cx: number, cy: number, r: number, color: string) {
  const s = (value: number) => (value * r).toFixed(1);
  const w = (0.12 * r).toFixed(1);
  return [
    `<g fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">`,
    `<rect x="${(cx - 0.42 * r).toFixed(1)}" y="${(cy - 0.08 * r).toFixed(1)}" width="${s(0.84)}" height="${s(0.5)}" rx="${s(0.06)}"/>`,
    `<rect x="${(cx - 0.5 * r).toFixed(1)}" y="${(cy - 0.3 * r).toFixed(1)}" width="${s(1)}" height="${s(0.22)}" rx="${s(0.06)}"/>`,
    `<line x1="${cx.toFixed(1)}" y1="${(cy - 0.3 * r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + 0.42 * r).toFixed(1)}"/>`,
    `<path d="M${cx.toFixed(1)} ${(cy - 0.3 * r).toFixed(1)} c${s(-0.1)} ${s(-0.28)} ${s(-0.42)} ${s(-0.3)} ${s(-0.36)} ${s(-0.08)} c${s(0.04)} ${s(0.1)} ${s(0.2)} ${s(0.1)} ${s(0.36)} ${s(0.08)} z"/>`,
    `<path d="M${cx.toFixed(1)} ${(cy - 0.3 * r).toFixed(1)} c${s(0.1)} ${s(-0.28)} ${s(0.42)} ${s(-0.3)} ${s(0.36)} ${s(-0.08)} c${s(-0.04)} ${s(0.1)} ${s(-0.2)} ${s(0.1)} ${s(-0.36)} ${s(0.08)} z"/>`,
    `</g>`,
  ].join("");
}

/** The stamp strip as SVG. Filled stamps are solid with a check mark; the last one is the gift. */
export function stampStripSvg(options: {
  total: number;
  filled: number;
  brandColor: string;
  width: number;
  height: number;
}): string {
  const { width, height } = options;
  const total = Math.min(Math.max(Math.round(options.total), 1), 20);
  const filled = Math.min(Math.max(Math.round(options.filled), 0), total);
  const { background, foreground } = cardColors(options.brandColor);
  const { rows, columns } = stampLayout(total);

  const padX = width * 0.05;
  const padY = height * 0.1;
  const cellW = (width - padX * 2) / columns;
  const cellH = (height - padY * 2) / rows;
  const r = Math.min(cellW, cellH) * 0.39;

  const circles: string[] = [];
  for (let index = 0; index < total; index++) {
    const row = Math.floor(index / columns);
    const inRow = row === rows - 1 ? total - columns * (rows - 1) : columns;
    const column = index - row * columns;
    // Center a shorter last row.
    const offset = ((columns - inRow) * cellW) / 2;
    const cx = padX + offset + cellW * (column + 0.5);
    const cy = padY + cellH * (row + 0.5);
    const isReward = index === total - 1;

    if (index < filled) {
      circles.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${foreground}"/>`);
      circles.push(checkMark(cx, cy, r, background));
    } else {
      const dash = isReward ? "" : ` stroke-dasharray="${(r * 0.32).toFixed(1)} ${(r * 0.22).toFixed(1)}"`;
      circles.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 0.94).toFixed(1)}" fill="none" stroke="${foreground}" stroke-opacity="${isReward ? 0.9 : 0.55}" stroke-width="${(r * 0.12).toFixed(1)}"${dash}/>`,
      );
      if (isReward) circles.push(gift(cx, cy, r, foreground));
    }
  }

  const panel = mixColors(background, foreground, 0.12);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${panel}"/>`,
    ...circles,
    `</svg>`,
  ].join("");
}

/** A simple stamp-shaped icon in the business color (used when there is no logo). */
export function brandIconSvg(brandColor: string, size: number): string {
  const { background, foreground } = cardColors(brandColor);
  const c = size / 2;
  const r = size * 0.3;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect width="${size}" height="${size}" fill="${background}"/>`,
    `<circle cx="${c}" cy="${c}" r="${r}" fill="${foreground}"/>`,
    checkMark(c, c, r, background),
    `</svg>`,
  ].join("");
}

/** The Yamouri "Y" icon (public/brand/yamouri-icon.png), read once. */
let yamouriIcon: Promise<Buffer> | undefined;

/**
 * The card icon for a business without a logo: the Yamouri "Y". If that file
 * can't be read, the simple stamp icon in the business color is used instead.
 */
export async function defaultIconPng(brandColor: string, size: number): Promise<Buffer> {
  try {
    yamouriIcon ??= readFile(join(process.cwd(), "public", "brand", "yamouri-icon.png"));
    return await sharp(await yamouriIcon).resize(size, size).png().toBuffer();
  } catch (error) {
    yamouriIcon = undefined;
    console.warn("Could not read the Yamouri icon, using the stamp icon:", error);
    return svgToPng(brandIconSvg(brandColor, size));
  }
}

export async function svgToPng(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** The business logo on a white square with a small margin (for icons). */
export async function squareLogoPng(logo: Buffer, size: number): Promise<Buffer> {
  const inner = Math.round(size * 0.8);
  const resized = await sharp(logo)
    .resize(inner, inner, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: "#FFFFFF" } })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toBuffer();
}

/** The logo made to fit inside a box, keeping its shape and transparency. */
export async function fitLogoPng(logo: Buffer, width: number, height: number): Promise<Buffer> {
  return sharp(logo)
    .resize(width, height, { fit: "inside", withoutEnlargement: false })
    .png()
    .toBuffer();
}

const MAX_LOGO_BYTES = 3 * 1024 * 1024;

/** Downloads the business logo (only from our Supabase Storage). Returns null if it fails: the card is still made. */
export async function fetchLogo(logoUrl: string | null | undefined): Promise<Buffer | null> {
  const url = trustedLogoUrl(logoUrl);
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return null;
    await sharp(bytes).metadata(); // throws if it is not an image
    return bytes;
  } catch (error) {
    console.warn("Could not load the business logo for the wallet card:", error);
    return null;
  }
}
