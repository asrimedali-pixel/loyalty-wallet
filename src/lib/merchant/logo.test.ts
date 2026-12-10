import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { logoPathFromUrl, MAX_LOGO_BYTES, normalizeLogo } from "./logo";

async function imageFile(width: number, height: number, format: "png" | "jpeg" | "webp", type = `image/${format}`) {
  const buffer = await sharp({
    create: { width, height, channels: 4, background: { r: 219, g: 39, b: 119, alpha: 0.5 } },
  })
    .toFormat(format)
    .toBuffer();
  return new File([new Uint8Array(buffer)], `logo.${format}`, { type });
}

describe("normalizeLogo", () => {
  it("shrinks a big image to fit 512x512 and saves it as PNG", async () => {
    const result = await normalizeLogo(await imageFile(2000, 1000, "jpeg"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const meta = await sharp(result.png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(256);
  });

  it("never makes a small logo bigger", async () => {
    const result = await normalizeLogo(await imageFile(120, 80, "webp"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const meta = await sharp(result.png).metadata();
    expect([meta.width, meta.height]).toEqual([120, 80]);
  });

  it("keeps transparency", async () => {
    const result = await normalizeLogo(await imageFile(64, 64, "png"));
    if (!result.ok) throw new Error("expected ok");
    expect((await sharp(result.png).metadata()).hasAlpha).toBe(true);
  });

  it("refuses files that are not real images, even if they claim to be", async () => {
    const fake = new File(["<svg onload=alert(1)>"], "logo.png", { type: "image/png" });
    expect(await normalizeLogo(fake)).toEqual({ ok: false, error: "logoType" });
  });

  it("refuses other file types (SVG, GIF, PDF...)", async () => {
    const svg = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    expect(await normalizeLogo(svg)).toEqual({ ok: false, error: "logoType" });
  });

  it("refuses files over 2 MB", async () => {
    const big = new File([new Uint8Array(MAX_LOGO_BYTES + 1)], "big.png", { type: "image/png" });
    expect(await normalizeLogo(big)).toEqual({ ok: false, error: "logoTooBig" });
  });
});

describe("logoPathFromUrl", () => {
  it("finds the storage path inside a public URL", () => {
    expect(
      logoPathFromUrl("https://abc.supabase.co/storage/v1/object/public/logos/m-1/logo-17.png"),
    ).toBe("m-1/logo-17.png");
    expect(logoPathFromUrl("https://elsewhere.com/logo.png")).toBeNull();
  });
});
