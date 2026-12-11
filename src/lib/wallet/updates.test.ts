import { generateKeyPairSync } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { ApnsOptions, ApnsReport } from "./apple/push";
import { getTestCertificates } from "./apple/test-certificates";
import type { GoogleWalletApi } from "./google/api";
import type { WalletSettings } from "./settings";
import { sampleCard } from "./test-fixtures";
import { failedUpdates, sendCampaignNotifications, sendCardUpdates, type CardToUpdate } from "./updates";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const liveSettings: WalletSettings = {
  apple: {
    mode: "live",
    passTypeId: "pass.ma.yamouri.loyalty",
    teamId: "AB12CD34EF",
    certificates: getTestCertificates(),
  },
  google: {
    mode: "live",
    issuerId: "3388000000012345678",
    serviceAccount: { clientEmail: "wallet@yamouri.iam.gserviceaccount.com", privateKey },
  },
};
const testSettings: WalletSettings = {
  apple: { mode: "test", problems: [] },
  google: { mode: "test", problems: [] },
};

function cardToUpdate(overrides: Partial<CardToUpdate> = {}): CardToUpdate {
  return { ...sampleCard(), pass_id: "p1", push_tokens: [], google_object_id: null, ...overrides };
}

function fakeApple(answer: (tokens: string[]) => ApnsReport) {
  const calls: { tokens: string[]; options: ApnsOptions }[] = [];
  const pushApple = async (tokens: string[], options: ApnsOptions) => {
    calls.push({ tokens, options });
    return answer(tokens);
  };
  return { calls, pushApple };
}

function fakeGoogle(answer: (kind: string, id: string) => "updated" | "missing" | Error) {
  const calls: { kind: string; resource: Record<string, unknown> }[] = [];
  const api = {
    patch: async (kind: string, resource: { id: string }) => {
      calls.push({ kind, resource });
      const outcome = answer(kind, resource.id);
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
  } as unknown as GoogleWalletApi;
  return { calls, api };
}

const siteUrl = "https://yamouri.ma";
const allSent = (tokens: string[]): ApnsReport => ({ sent: tokens.length, invalidTokens: [], failed: 0 });

describe("sendCardUpdates", () => {
  it("test mode: sends nothing", async () => {
    const apple = fakeApple(allSent);
    const report = await sendCardUpdates([cardToUpdate({ push_tokens: ["aa11"] })], {
      settings: testSettings,
      siteUrl,
      forgetPushTokens: async () => {},
      pushApple: apple.pushApple,
    });
    expect(report).toEqual({ apple: "off", google: "off" });
    expect(apple.calls).toHaveLength(0);
  });

  it("Apple: one push per iPhone holding the card, with the live Pass Type ID", async () => {
    const apple = fakeApple(allSent);
    const google = fakeGoogle(() => "updated");
    const report = await sendCardUpdates([cardToUpdate({ push_tokens: ["aa11", "bb22"] })], {
      settings: liveSettings,
      siteUrl,
      forgetPushTokens: async () => {},
      pushApple: apple.pushApple,
      googleApi: google.api,
    });
    expect(apple.calls).toHaveLength(1);
    expect(apple.calls[0].tokens).toEqual(["aa11", "bb22"]);
    expect(apple.calls[0].options.passTypeId).toBe("pass.ma.yamouri.loyalty");
    expect(report.apple).toEqual({ sent: 2, removed: 0, failed: 0 });
    expect(google.calls).toHaveLength(0);
    expect(report.google).toEqual({ updated: 0, missing: 0, failed: 0, designUpdated: false });
  });

  it("Apple: removes iPhones that Apple says are gone", async () => {
    const apple = fakeApple(() => ({ sent: 1, invalidTokens: ["dead"], failed: 0 }));
    const forgetPushTokens = vi.fn(async () => {});
    const report = await sendCardUpdates([cardToUpdate({ push_tokens: ["aa11", "dead"] })], {
      settings: liveSettings,
      siteUrl,
      forgetPushTokens,
      pushApple: apple.pushApple,
    });
    expect(forgetPushTokens).toHaveBeenCalledWith(["dead"]);
    expect(report.apple).toEqual({ sent: 1, removed: 1, failed: 0 });
  });

  it("Google: sends the new stamps for cards that are in Google Wallet", async () => {
    const google = fakeGoogle(() => "updated");
    const report = await sendCardUpdates(
      [
        cardToUpdate({ stamps: 7, google_object_id: "3388000000012345678.card-0a1b" }),
        cardToUpdate({ pass_id: "p2", google_object_id: null }),
      ],
      { settings: liveSettings, siteUrl, forgetPushTokens: async () => {}, googleApi: google.api },
    );
    expect(google.calls).toHaveLength(1);
    expect(google.calls[0].kind).toBe("loyaltyObject");
    expect(google.calls[0].resource).toMatchObject({
      id: "3388000000012345678.card-0a1b",
      loyaltyPoints: { balance: { string: "7/10" } },
    });
    expect(report.google).toMatchObject({ updated: 1, missing: 0, failed: 0 });
  });

  it("Google: after a design change, also sends the new design (class)", async () => {
    const google = fakeGoogle(() => "updated");
    const report = await sendCardUpdates(
      [cardToUpdate({ merchant_name: "Salon Yasmine 2", google_object_id: "3388000000012345678.card-0a1b" })],
      { settings: liveSettings, siteUrl, forgetPushTokens: async () => {}, googleApi: google.api },
      { designChanged: true },
    );
    expect(google.calls.map((call) => call.kind)).toEqual(["loyaltyClass", "loyaltyObject"]);
    expect(google.calls[0].resource).toMatchObject({ issuerName: "Salon Yasmine 2" });
    expect(report.google).toMatchObject({ designUpdated: true, updated: 1 });
  });

  it("never throws: wallet problems are counted, not raised", async () => {
    const apple = fakeApple(() => {
      throw new Error("certificate expired");
    });
    const google = fakeGoogle((_kind, id) => (id.endsWith("a") ? "missing" : new Error("Google down")));
    const report = await sendCardUpdates(
      [
        cardToUpdate({ push_tokens: ["aa11"], google_object_id: "3388000000012345678.card-a" }),
        cardToUpdate({ pass_id: "p2", google_object_id: "3388000000012345678.card-b" }),
      ],
      { settings: liveSettings, siteUrl, forgetPushTokens: async () => {}, pushApple: apple.pushApple, googleApi: google.api },
    );
    expect(report.apple).toEqual({ sent: 0, removed: 0, failed: 1 });
    expect(report.google).toMatchObject({ updated: 0, missing: 1, failed: 1 });
  });
});

describe("sendCampaignNotifications", () => {
  const message = { sendId: "5f1e0c4a-0000-4000-8000-000000000001", text: "-20% l'youm" };
  const now = new Date("2026-12-14T14:00:00Z");

  function fakeGoogleMessages(answer: (id: string) => "added" | "missing" | Error) {
    const calls: { id: string; message: Record<string, unknown> }[] = [];
    const api = {
      addMessage: async (id: string, body: Record<string, unknown>) => {
        calls.push({ id, message: body });
        const outcome = answer(id);
        if (outcome instanceof Error) throw outcome;
        return outcome;
      },
    } as unknown as GoogleWalletApi;
    return { calls, api };
  }

  it("test mode: tells nobody", async () => {
    const apple = fakeApple(allSent);
    const report = await sendCampaignNotifications([cardToUpdate({ push_tokens: ["aa11"] })], message, {
      settings: testSettings,
      siteUrl,
      forgetPushTokens: async () => {},
      pushApple: apple.pushApple,
    });
    expect(report).toEqual({ apple: "off", google: "off" });
    expect(apple.calls).toHaveLength(0);
  });

  it("Apple: pushes the iPhones; Google: adds the message with a notification", async () => {
    const apple = fakeApple(allSent);
    const google = fakeGoogleMessages(() => "added");
    const report = await sendCampaignNotifications(
      [
        cardToUpdate({ push_tokens: ["aa11"] }),
        cardToUpdate({ pass_id: "p2", merchant_name: "Café Atlas", google_object_id: "3388000000012345678.card-b" }),
      ],
      message,
      {
        settings: liveSettings,
        siteUrl,
        forgetPushTokens: async () => {},
        pushApple: apple.pushApple,
        googleApi: google.api,
        now,
      },
    );
    expect(apple.calls.map((call) => call.tokens)).toEqual([["aa11"]]);
    expect(google.calls).toHaveLength(1);
    expect(google.calls[0].id).toBe("3388000000012345678.card-b");
    expect(google.calls[0].message).toMatchObject({
      id: `campaign-${message.sendId}`,
      header: "Café Atlas",
      body: "-20% l'youm",
      messageType: "TEXT_AND_NOTIFY",
    });
    expect(report).toEqual({
      apple: { sent: 1, removed: 0, failed: 0 },
      google: { updated: 1, missing: 0, failed: 0, designUpdated: false },
    });
    expect(failedUpdates(report)).toBe(0);
  });

  it("never throws, and counts what failed", async () => {
    const apple = fakeApple(() => ({ sent: 0, invalidTokens: [], failed: 2 }));
    const google = fakeGoogleMessages((id) => (id.endsWith("a") ? "missing" : new Error("Google down")));
    const report = await sendCampaignNotifications(
      [
        cardToUpdate({ push_tokens: ["aa11", "bb22"], google_object_id: "3388000000012345678.card-a" }),
        cardToUpdate({ pass_id: "p2", google_object_id: "3388000000012345678.card-b" }),
      ],
      message,
      { settings: liveSettings, siteUrl, forgetPushTokens: async () => {}, pushApple: apple.pushApple, googleApi: google.api },
    );
    expect(report.google).toMatchObject({ updated: 0, missing: 1, failed: 1 });
    expect(failedUpdates(report)).toBe(3);
  });
});
