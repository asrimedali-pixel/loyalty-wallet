import { createPrivateKey } from "node:crypto";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { walletCardContent } from "../card-content";
import { sampleCard } from "../test-fixtures";
import { appleWebServiceFor, applePassImages, buildApplePass } from "./build-pass";
import { appleColor, applePassJson } from "./pass-json";
import { getTestCertificates, TEST_PASS_TYPE_ID } from "./test-certificates";

const siteUrl = "https://yamouri.ma";
const ids = { passTypeId: "pass.ma.yamouri.loyalty", teamId: "AB12CD34EF" };
const authenticationToken = "f".repeat(48);

describe("Apple pass.json", () => {
  it("describes a store card with stamps, reward, customer and QR code", () => {
    const json = applePassJson(walletCardContent(sampleCard(), { siteUrl, testMode: false }), ids);
    expect(json).toMatchObject({
      formatVersion: 1,
      passTypeIdentifier: "pass.ma.yamouri.loyalty",
      teamIdentifier: "AB12CD34EF",
      serialNumber: "0a1b2c3d4e5f60718293a4b5c6d7e8f9",
      organizationName: "Salon Yasmine",
      logoText: "Salon Yasmine",
      backgroundColor: "rgb(219, 39, 119)",
      foregroundColor: "rgb(255, 255, 255)",
      sharingProhibited: true,
      barcodes: [
        {
          format: "PKBarcodeFormatQR",
          message: "0a1b2c3d4e5f60718293a4b5c6d7e8f9",
          altText: "0A1B-2C3D",
        },
      ],
    });
    expect(json.storeCard.headerFields).toEqual([{ key: "stamps", label: "الطوابع", value: "3/10" }]);
    expect(json.storeCard.auxiliaryFields).toEqual([
      { key: "progress", label: "فين وصلتي", value: "باقي ليك 7 طوابع على الهدية", changeMessage: "%@" },
    ]);
    expect(json).not.toHaveProperty("webServiceURL");
    expect(json).not.toHaveProperty("authenticationToken");
    expect(json.storeCard.secondaryFields.map((field) => field.value)).toEqual([
      "10 طوابع = Brushing بالمجان",
      "خديجة",
    ]);
    expect(json.storeCard.backFields.map((field) => field.key)).toEqual([
      "how",
      "rewards",
      "city",
      "phone",
      "page",
      "number",
    ]);
  });

  it("shows the latest message, and a TEST line on test cards", () => {
    const content = walletCardContent(sampleCard({ last_message: "-20% had l'weekend" }), {
      siteUrl,
      testMode: true,
    });
    const json = applePassJson(content, ids);
    expect(json.storeCard.auxiliaryFields[1]).toEqual({
      key: "news",
      label: "جديد",
      value: "-20% had l'weekend",
      changeMessage: "%@",
    });
    expect(json.storeCard.backFields[0]).toEqual({ key: "test", label: "TEST", value: "بطاقة تجربة، ماشي صالحة" });
    expect(json.storeCard.backFields[1]).toEqual({ key: "newsText", label: "جديد", value: "-20% had l'weekend" });
  });

  it("a message sent twice still changes the card (so the iPhone notifies), but reads the same", () => {
    const again = "-20% had l'weekend\u200B";
    const json = applePassJson(walletCardContent(sampleCard({ last_message: again }), { siteUrl, testMode: false }), ids);
    expect(json.storeCard.auxiliaryFields[1].value).toBe(again);
    expect(json.storeCard.backFields.find((field) => field.key === "newsText")?.value).toBe("-20% had l'weekend");
  });

  it("live cards tell the iPhone where to ask for updates, with the card's secret", () => {
    const content = walletCardContent(sampleCard(), { siteUrl, testMode: false });
    const json = applePassJson(content, ids, {
      url: "https://yamouri.ma/api/passkit",
      authenticationToken: "a".repeat(48),
    });
    expect(json).toMatchObject({ webServiceURL: "https://yamouri.ma/api/passkit", authenticationToken: "a".repeat(48) });
  });

  it("writes colors the way Apple wants", () => {
    expect(appleColor("#0F766E")).toBe("rgb(15, 118, 110)");
  });
});

describe("Apple card images", () => {
  it("makes the strip and icon at 3 sizes, and a logo only when there is one", async () => {
    const withoutLogo = await applePassImages({ logo: null, brandColor: "#0F766E", stamps: 4, total: 10 });
    expect(Object.keys(withoutLogo).sort()).toEqual([
      "icon.png",
      "icon@2x.png",
      "icon@3x.png",
      "strip.png",
      "strip@2x.png",
      "strip@3x.png",
    ]);
    expect(await sharp(withoutLogo["strip@2x.png"]).metadata()).toMatchObject({ width: 750, height: 246 });
    expect(await sharp(withoutLogo["icon@3x.png"]).metadata()).toMatchObject({ width: 87, height: 87 });

    const logo = await sharp({ create: { width: 400, height: 200, channels: 4, background: "#FF0000" } })
      .png()
      .toBuffer();
    const withLogo = await applePassImages({ logo, brandColor: "#0F766E", stamps: 4, total: 10 });
    expect(await sharp(withLogo["logo@2x.png"]).metadata()).toMatchObject({ width: 100, height: 50 });
  });
});

describe("buildApplePass", () => {
  /** .pkpass files are zip files that store their content uncompressed here: easy to inspect. */
  const contains = (zip: Buffer, text: string) => zip.includes(Buffer.from(text));

  it("test mode: complete signed file, with the test ids", async () => {
    const zip = await buildApplePass(sampleCard(), {
      siteUrl,
      settings: { mode: "test", problems: [] },
      authenticationToken,
    });
    expect(zip.subarray(0, 2).toString()).toBe("PK");
    for (const name of ["pass.json", "manifest.json", "signature", "icon.png", "strip@3x.png"]) {
      expect(contains(zip, name), name).toBe(true);
    }
    expect(contains(zip, `"passTypeIdentifier":"${TEST_PASS_TYPE_ID}"`)).toBe(true);
    expect(contains(zip, "webServiceURL")).toBe(false);
  });

  it("no update address on http (Apple requires https)", () => {
    expect(appleWebServiceFor("http://localhost:3000", authenticationToken)).toBeUndefined();
    expect(appleWebServiceFor("https://yamouri.ma", "short")).toBeUndefined();
    expect(appleWebServiceFor("https://yamouri.ma", authenticationToken)).toEqual({
      url: "https://yamouri.ma/api/passkit",
      authenticationToken,
    });
  });

  it("live mode: uses your Pass Type ID and Team ID", async () => {
    const zip = await buildApplePass(sampleCard(), {
      siteUrl,
      settings: { mode: "live", ...ids, certificates: getTestCertificates() },
      authenticationToken,
    });
    expect(contains(zip, '"passTypeIdentifier":"pass.ma.yamouri.loyalty"')).toBe(true);
    expect(contains(zip, '"teamIdentifier":"AB12CD34EF"')).toBe(true);
    expect(contains(zip, '"webServiceURL":"https://yamouri.ma/api/passkit"')).toBe(true);
    expect(contains(zip, `"authenticationToken":"${authenticationToken}"`)).toBe(true);
  });

  it("live mode: accepts a key in the 'BEGIN PRIVATE KEY' format that the README's openssl command makes", async () => {
    const certificates = getTestCertificates();
    const pkcs8Key = createPrivateKey(certificates.signerKey).export({ type: "pkcs8", format: "pem" }).toString();
    expect(pkcs8Key.startsWith("-----BEGIN PRIVATE KEY-----")).toBe(true);
    const zip = await buildApplePass(sampleCard(), {
      siteUrl,
      settings: { mode: "live", ...ids, certificates: { ...certificates, signerKey: pkcs8Key } },
      authenticationToken,
    });
    expect(contains(zip, "signature")).toBe(true);
  });
});
