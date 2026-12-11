import { generateKeyPairSync } from "node:crypto";

import { decodeJwt, importSPKI, jwtVerify } from "jose";
import { describe, expect, it } from "vitest";

import { walletCardContent } from "../card-content";
import { sampleCard } from "../test-fixtures";
import type { GoogleWalletApi } from "./api";
import { buildGoogleWallet } from "./build-link";
import { googleCampaignMessage, googleIds, googleLoyaltyClass, googleLoyaltyObject } from "./objects";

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
    expect(object.textModulesData.map((module) => module.id)).toEqual(["progress", "reward", "how", "rewards"]);
    expect(object.textModulesData[0].body).toBe("باقي ليك 7 طوابع على الهدية");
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

  /** A stand-in for the Google Wallet API: succeeds, or fails like an unreachable server. */
  function fakeApi(fail = false) {
    const calls: { action: string; kind: string; id: string }[] = [];
    const record = (action: string) => async (kind: string, resource: { id: string }) => {
      calls.push({ action, kind, id: resource.id });
      if (fail) throw new Error("network down");
      return action === "insertIfMissing" ? "created" : "updated";
    };
    const api = { insertIfMissing: record("insertIfMissing"), upsert: record("upsert"), patch: record("patch") };
    return { calls, api: api as unknown as GoogleWalletApi };
  }

  async function verifiedPayload(url: string) {
    expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);
    const token = url.split("/").pop()!;
    const { payload, protectedHeader } = await jwtVerify(token, await importSPKI(publicKey, "RS256"), {
      issuer: "wallet@yamouri.iam.gserviceaccount.com",
      audience: "google",
    });
    expect(protectedHeader.alg).toBe("RS256");
    expect(payload).toMatchObject({ typ: "savetowallet", origins: [siteUrl] });
    expect(decodeJwt(token).iat).toBeTypeOf("number");
    return { payload: payload.payload as Record<string, unknown>, length: url.length };
  }

  it("live mode: creates the card at Google first, then gives a short link with just its id", async () => {
    const { calls, api } = fakeApi();
    const result = await buildGoogleWallet(card, { siteUrl, settings: live, api });
    expect(result.mode).toBe("live");
    if (result.mode !== "live") return;
    expect(result).toMatchObject({ objectId: ids.objectId, createdThroughApi: true });
    expect(calls).toEqual([
      { action: "insertIfMissing", kind: "loyaltyClass", id: ids.classId },
      { action: "upsert", kind: "loyaltyObject", id: ids.objectId },
    ]);
    const { payload, length } = await verifiedPayload(result.url);
    expect(payload).toEqual({ loyaltyObjects: [{ id: ids.objectId, classId: ids.classId }] });
    expect(length).toBeLessThan(1000);
  });

  it("live mode: if Google's API is unreachable, the link carries the whole card instead", async () => {
    const { api } = fakeApi(true);
    const result = await buildGoogleWallet(card, { siteUrl, settings: live, api });
    if (result.mode !== "live") throw new Error("expected live mode");
    expect(result.createdThroughApi).toBe(false);
    const { payload } = await verifiedPayload(result.url);
    expect(payload).toMatchObject({
      loyaltyClasses: [{ id: ids.classId }],
      loyaltyObjects: [{ id: ids.objectId }],
    });
  });
});

describe("Google Wallet campaign message", () => {
  it("notifies, shows the business name, and keeps a stable id for retries", () => {
    const now = new Date("2026-12-14T14:00:00Z");
    const message = googleCampaignMessage(
      { sendId: "5f1e0c4a-0000-4000-8000-000000000001", text: "-15% l'youm ☕", businessName: "Café Atlas" },
      now,
    );
    expect(message).toEqual({
      id: "campaign-5f1e0c4a-0000-4000-8000-000000000001",
      header: "Café Atlas",
      body: "-15% l'youm ☕",
      messageType: "TEXT_AND_NOTIFY",
      displayInterval: { start: { date: "2026-12-14T14:00:00.000Z" }, end: { date: "2027-01-13T14:00:00.000Z" } },
    });
  });

  it("the latest message is no longer copied into the card's text (it is sent as a message)", () => {
    const content = walletCardContent(sampleCard({ last_message: "Promo" }), { siteUrl, testMode: false });
    const card = sampleCard();
    const object = googleLoyaltyObject(content, googleIds(issuerId, card.merchant_id, card.serial_number));
    expect(JSON.stringify(object)).not.toContain("Promo");
  });
});
