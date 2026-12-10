import { generateKeyPairSync } from "node:crypto";

import { decodeJwt, importSPKI, jwtVerify } from "jose";
import { describe, expect, it } from "vitest";

import { walletCardContent } from "../card-content";
import { sampleCard } from "../test-fixtures";
import { buildGoogleWallet } from "./build-link";
import { googleIds, googleLoyaltyClass, googleLoyaltyObject } from "./objects";

const siteUrl = "https://yamouri.ma";
const issuerId = "3388000000012345678";
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
const live = {
  mode: "live" as const,
  issuerId,
  serviceAccount: { clientEmail: "wallet@yamouri.iam.gserviceaccount.com", privateKey },
};

describe("Google Wallet card", () => {
  const card = sampleCard();
  const ids = googleIds(issuerId, card.merchant_id, card.serial_number);

  it("uses one class per business and one object per customer card", () => {
    expect(ids).toEqual({
      classId: `${issuerId}.business-11111111-2222-3333-4444-555555555555`,
      objectId: `${issuerId}.card-0a1b2c3d4e5f60718293a4b5c6d7e8f9`,
    });
  });

  it("describes the business (class) and the customer's card (object)", () => {
    const content = walletCardContent(card, { siteUrl, testMode: false });
    expect(googleLoyaltyClass(content, { classId: ids.classId, logoUrl: "https://x/logo.png" })).toMatchObject({
      issuerName: "Salon Yasmine",
      programName: "بطاقة الوفاء",
      programLogo: { sourceUri: { uri: "https://x/logo.png" } },
      hexBackgroundColor: "#DB2777",
      reviewStatus: "UNDER_REVIEW",
    });
    const object = googleLoyaltyObject(content, ids);
    expect(object).toMatchObject({
      id: ids.objectId,
      classId: ids.classId,
      state: "ACTIVE",
      accountName: "خديجة",
      loyaltyPoints: { label: "الطوابع", balance: { string: "3/10" } },
      barcode: { type: "QR_CODE", value: card.serial_number, alternateText: "0A1B-2C3D" },
    });
    expect(object.textModulesData.map((module) => module.id)).toEqual(["reward", "how", "rewards"]);
    expect(object.linksModuleData.uris.map((link) => link.uri)).toEqual([
      "https://yamouri.ma/salon-yasmine",
      "tel:+212522123456",
    ]);
  });

  it("test mode: shows what Google would receive, with our icon when there is no logo", async () => {
    const result = await buildGoogleWallet(card, { siteUrl, settings: { mode: "test", problems: ["x"] } });
    expect(result.mode).toBe("test");
    if (result.mode !== "test") return;
    expect(result.problems).toEqual(["x"]);
    expect(result.loyaltyClass).toMatchObject({
      programLogo: { sourceUri: { uri: "https://yamouri.ma/api/wallet/icon/salon-yasmine" } },
    });
  });

  it("live mode: a save link signed with the service account key", async () => {
    const result = await buildGoogleWallet(card, { siteUrl, settings: live });
    expect(result.mode).toBe("live");
    if (result.mode !== "live") return;
    expect(result.url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);

    const token = result.url.split("/").pop()!;
    const { payload, protectedHeader } = await jwtVerify(token, await importSPKI(publicKey, "RS256"), {
      issuer: "wallet@yamouri.iam.gserviceaccount.com",
      audience: "google",
    });
    expect(protectedHeader.alg).toBe("RS256");
    expect(payload).toMatchObject({
      typ: "savetowallet",
      origins: [siteUrl],
      payload: {
        loyaltyClasses: [{ id: `${issuerId}.business-11111111-2222-3333-4444-555555555555` }],
        loyaltyObjects: [{ id: `${issuerId}.card-0a1b2c3d4e5f60718293a4b5c6d7e8f9` }],
      },
    });
    expect(decodeJwt(token).iat).toBeTypeOf("number");
  });
});
