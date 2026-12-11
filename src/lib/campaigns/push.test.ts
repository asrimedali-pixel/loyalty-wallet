import { describe, expect, it } from "vitest";

import type { ApnsReport } from "@/lib/wallet/apple/push";
import { getTestCertificates } from "@/lib/wallet/apple/test-certificates";
import type { WalletSettings } from "@/lib/wallet/settings";
import { sampleCard } from "@/lib/wallet/test-fixtures";
import {
  canNotifyWallets,
  pushCampaignSend,
  pushCampaignSends,
  schedulerSecret,
  type CampaignCard,
  type CampaignPushStore,
} from "./push";

const appleOnly: WalletSettings = {
  apple: { mode: "live", passTypeId: "pass.ma.yamouri.loyalty", teamId: "AB12CD34EF", certificates: getTestCertificates() },
  google: { mode: "test", problems: [] },
};
const testMode: WalletSettings = { apple: { mode: "test", problems: [] }, google: { mode: "test", problems: [] } };

function card(overrides: Partial<CampaignCard> = {}): CampaignCard {
  return {
    ...sampleCard(),
    pass_id: "p1",
    push_tokens: ["aa11"],
    google_object_id: null,
    send_message: "-20% l'youm",
    ...overrides,
  };
}

/** A fake database: hands out the cards of each send once, and records what was finished. */
function fakeStore(cardsBySend: Record<string, CampaignCard[] | Error>) {
  const claimed: string[] = [];
  const finished: { sendId: string; failed: number; deadTokens: string[] }[] = [];
  const store: CampaignPushStore = {
    async claim(sendId) {
      claimed.push(sendId);
      const cards = cardsBySend[sendId] ?? [];
      if (cards instanceof Error) throw cards;
      cardsBySend[sendId] = [];
      return cards;
    },
    async finish(sendId, result) {
      finished.push({ sendId, ...result });
    },
  };
  return { store, claimed, finished };
}

const pushApple = (answer: (tokens: string[]) => ApnsReport) => async (tokens: string[]) => answer(tokens);
const siteUrl = "https://yamouri.ma";

describe("campaign push", () => {
  it("only a server with wallet keys tells the wallets", () => {
    expect(canNotifyWallets(testMode)).toBe(false);
    expect(canNotifyWallets(appleOnly)).toBe(true);
  });

  it("claims the send, pushes each iPhone, then closes it with the dead iPhones", async () => {
    const { store, finished } = fakeStore({
      s1: [card({ push_tokens: ["aa11", "dead"] }), card({ pass_id: "p2", push_tokens: ["bb22"] })],
    });
    const summary = await pushCampaignSend("s1", store, {
      settings: appleOnly,
      siteUrl,
      pushApple: pushApple((tokens) => ({
        sent: tokens.filter((token) => token !== "dead").length,
        invalidTokens: tokens.filter((token) => token === "dead"),
        failed: 0,
      })),
    });
    expect(summary).toMatchObject({ sendId: "s1", cards: 2, failed: 0 });
    expect(finished).toEqual([{ sendId: "s1", failed: 0, deadTokens: ["dead"] }]);
  });

  it("nothing to do (already taken, or no card in a wallet): no push, nothing closed", async () => {
    const { store, finished } = fakeStore({});
    expect(await pushCampaignSend("s1", store, { settings: appleOnly, siteUrl })).toBeNull();
    expect(finished).toEqual([]);
  });

  it("counts failed wallet updates in the history", async () => {
    const { store, finished } = fakeStore({ s1: [card()] });
    await pushCampaignSend("s1", store, {
      settings: appleOnly,
      siteUrl,
      pushApple: pushApple(() => ({ sent: 0, invalidTokens: [], failed: 1 })),
    });
    expect(finished[0]).toMatchObject({ failed: 1 });
  });

  it("one broken send doesn't stop the others", async () => {
    const { store, claimed, finished } = fakeStore({ s1: new Error("database down"), s2: [card()] });
    const result = await pushCampaignSends(["s1", "s2"], store, {
      settings: appleOnly,
      siteUrl,
      pushApple: pushApple((tokens) => ({ sent: tokens.length, invalidTokens: [], failed: 0 })),
    });
    expect(claimed).toEqual(["s1", "s2"]);
    expect(result.errors).toBe(1);
    expect(result.pushed.map((summary) => summary.sendId)).toEqual(["s2"]);
    expect(finished.map((entry) => entry.sendId)).toEqual(["s2"]);
  });
});

describe("schedulerSecret", () => {
  const secret = "ab".repeat(32);

  it("reads the secret the database sends", () => {
    expect(schedulerSecret(`Bearer ${secret}`)).toBe(secret);
  });

  it("refuses anything else", () => {
    expect(schedulerSecret(null)).toBeNull();
    expect(schedulerSecret("")).toBeNull();
    expect(schedulerSecret(secret)).toBeNull();
    expect(schedulerSecret("Bearer short")).toBeNull();
    expect(schedulerSecret(`Bearer ${secret}' or 1=1`)).toBeNull();
    expect(schedulerSecret(`Basic ${secret}`)).toBeNull();
  });
});
