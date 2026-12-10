import "server-only";

import { PKPass } from "passkit-generator";

import { brandIconSvg, fetchLogo, fitLogoPng, squareLogoPng, stampStripSvg, svgToPng } from "../images";
import { walletCardContent, type WalletCardData } from "../card-content";
import type { AppleSettings } from "../settings";
import { applePassJson, type AppleWebService } from "./pass-json";
import { getTestCertificates, TEST_PASS_TYPE_ID, TEST_TEAM_ID } from "./test-certificates";

/**
 * Builds the .pkpass file (a signed zip) for one customer card.
 * Live mode: signed with your Apple certificate -> iPhones accept it.
 * Test mode: signed with a throwaway certificate -> complete file, but
 *            iPhones refuse it (only for checking the content).
 */

const SCALES = [1, 2, 3] as const;
const STRIP = { width: 375, height: 123 }; // Apple's size for store cards, in points
const ICON = 29;
const LOGO = 50;

function fileName(base: string, scale: number) {
  return scale === 1 ? `${base}.png` : `${base}@${scale}x.png`;
}

export async function applePassImages(options: {
  logo: Buffer | null;
  brandColor: string;
  stamps: number;
  total: number;
}): Promise<Record<string, Buffer>> {
  const files: Record<string, Buffer> = {};
  await Promise.all(
    SCALES.map(async (scale) => {
      files[fileName("strip", scale)] = await svgToPng(
        stampStripSvg({
          total: options.total,
          filled: options.stamps,
          brandColor: options.brandColor,
          width: STRIP.width * scale,
          height: STRIP.height * scale,
        }),
      );
      files[fileName("icon", scale)] = options.logo
        ? await squareLogoPng(options.logo, ICON * scale)
        : await svgToPng(brandIconSvg(options.brandColor, ICON * scale));
      if (options.logo) files[fileName("logo", scale)] = await fitLogoPng(options.logo, LOGO * scale, LOGO * scale);
    }),
  );
  return files;
}

/**
 * Where live cards ask for updates: our /api/passkit routes. Apple only
 * accepts https, so cards made on http://localhost don't get it (they can't
 * be added to an iPhone anyway).
 */
export function appleWebServiceFor(siteUrl: string, authenticationToken: string): AppleWebService | undefined {
  if (!siteUrl.startsWith("https://") || authenticationToken.length < 16) return undefined;
  return { url: `${siteUrl}/api/passkit`, authenticationToken };
}

export async function buildApplePass(
  card: WalletCardData,
  options: { siteUrl: string; settings: AppleSettings; authenticationToken: string },
): Promise<Buffer> {
  const { settings } = options;
  const live = settings.mode === "live";
  const webService = live ? appleWebServiceFor(options.siteUrl, options.authenticationToken) : undefined;
  const content = walletCardContent(card, { siteUrl: options.siteUrl, testMode: !live });
  const ids = live
    ? { passTypeId: settings.passTypeId, teamId: settings.teamId }
    : { passTypeId: TEST_PASS_TYPE_ID, teamId: TEST_TEAM_ID };

  const images = await applePassImages({
    logo: await fetchLogo(card.logo_url),
    brandColor: card.brand_color,
    stamps: content.stamps,
    total: content.stampsRequired,
  });

  const pass = new PKPass(
    { "pass.json": Buffer.from(JSON.stringify(applePassJson(content, ids, webService))), ...images },
    live ? settings.certificates : getTestCertificates(),
  );
  return pass.getAsBuffer();
}
