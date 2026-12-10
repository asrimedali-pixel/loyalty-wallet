import { generateKeyPairSync } from "node:crypto";

import { decodeJwt } from "jose";
import { beforeEach, describe, expect, it } from "vitest";

import { clearGoogleTokenCache, GoogleApiError, GoogleWalletApi, TOKEN_URL, WALLET_API } from "./api";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
const account = { clientEmail: "wallet@yamouri.iam.gserviceaccount.com", privateKey };

type Call = { url: string; method: string; body: string; auth: string | null };

/** A fake Google: answers from a list of rules, and records every request. */
function fakeGoogle(answer: (call: Call) => { status: number; body?: unknown }) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      body: String(init?.body ?? ""),
      auth: headers.get("authorization"),
    };
    calls.push(call);
    if (call.url === TOKEN_URL) {
      return Response.json({ access_token: `token-${calls.length}`, expires_in: 3600 });
    }
    const { status, body } = answer(call);
    return new Response(body === undefined ? "" : JSON.stringify(body), { status });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const object = { id: "3388000000012345678.card-abc", classId: "3388000000012345678.business-x" };

describe("Google Wallet API", () => {
  beforeEach(() => clearGoogleTokenCache());

  it("signs in with the service account (OAuth) and reuses the token", async () => {
    const google = fakeGoogle(() => ({ status: 200, body: {} }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await api.patch("loyaltyObject", object);
    await api.patch("loyaltyObject", object);

    const tokenCalls = google.calls.filter((call) => call.url === TOKEN_URL);
    expect(tokenCalls).toHaveLength(1);
    const form = new URLSearchParams(tokenCalls[0].body);
    expect(form.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    expect(decodeJwt(form.get("assertion")!)).toMatchObject({
      iss: account.clientEmail,
      aud: TOKEN_URL,
      scope: "https://www.googleapis.com/auth/wallet_object.issuer",
    });
    const apiCalls = google.calls.filter((call) => call.url !== TOKEN_URL);
    expect(apiCalls.every((call) => call.auth === "Bearer token-1")).toBe(true);
  });

  it("gets a new token when the old one is about to expire", async () => {
    let now = 1_000_000;
    const google = fakeGoogle(() => ({ status: 200 }));
    const api = new GoogleWalletApi(account, google.fetchImpl, () => now);
    await api.patch("loyaltyObject", object);
    now += 3_559_000; // 59 min 19 s later: less than a minute left
    await api.patch("loyaltyObject", object);
    expect(google.calls.filter((call) => call.url === TOKEN_URL)).toHaveLength(2);
  });

  it("upsert: creates, or updates when the card already exists", async () => {
    const created = fakeGoogle(() => ({ status: 200 }));
    expect(await new GoogleWalletApi(account, created.fetchImpl).upsert("loyaltyObject", object)).toBe("created");
    expect(created.calls[1]).toMatchObject({ url: `${WALLET_API}/loyaltyObject`, method: "POST" });

    clearGoogleTokenCache();
    const exists = fakeGoogle((call) => ({ status: call.method === "POST" ? 409 : 200 }));
    expect(await new GoogleWalletApi(account, exists.fetchImpl).upsert("loyaltyObject", object)).toBe("updated");
    expect(exists.calls[2]).toMatchObject({
      url: `${WALLET_API}/loyaltyObject/3388000000012345678.card-abc`,
      method: "PATCH",
    });
    expect(JSON.parse(exists.calls[2].body)).toEqual(object);
  });

  it("insertIfMissing leaves an existing design alone", async () => {
    const google = fakeGoogle(() => ({ status: 409 }));
    expect(await new GoogleWalletApi(account, google.fetchImpl).insertIfMissing("loyaltyClass", object)).toBe("exists");
    expect(google.calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
  });

  it("patch says 'missing' for a card the customer never saved", async () => {
    const google = fakeGoogle(() => ({ status: 404 }));
    expect(await new GoogleWalletApi(account, google.fetchImpl).patch("loyaltyObject", object)).toBe("missing");
  });

  it("reports other errors clearly", async () => {
    const google = fakeGoogle(() => ({ status: 403, body: { error: { message: "No access" } } }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await expect(api.patch("loyaltyObject", object)).rejects.toThrow(GoogleApiError);
    await expect(api.upsert("loyaltyClass", object)).rejects.toThrow(/403/);
  });

  it("reports a failed sign-in", async () => {
    const fetchImpl = (async () => Response.json({ error: "invalid_grant" }, { status: 400 })) as typeof fetch;
    await expect(new GoogleWalletApi(account, fetchImpl).patch("loyaltyObject", object)).rejects.toThrow(
      /sign-in failed/,
    );
  });
});

describe("Google Wallet messages (campaigns)", () => {
  beforeEach(() => clearGoogleTokenCache());

  const message = {
    id: "campaign-abc",
    header: "Salon Yasmine",
    body: "-20% today",
    messageType: "TEXT_AND_NOTIFY" as const,
  };

  it("adds the message to the card", async () => {
    const google = fakeGoogle(() => ({ status: 200, body: {} }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await expect(api.addMessage(object.id, message)).resolves.toBe("added");

    const call = google.calls.find((request) => request.url !== TOKEN_URL)!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${WALLET_API}/loyaltyObject/${encodeURIComponent(object.id)}/addMessage`);
    expect(JSON.parse(call.body)).toEqual({ message });
  });

  it("a retry of the same message (409) counts as added", async () => {
    const google = fakeGoogle(() => ({ status: 409, body: { error: { message: "exists" } } }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await expect(api.addMessage(object.id, message)).resolves.toBe("added");
  });

  it("a card Google doesn't have (404) is 'missing'", async () => {
    const google = fakeGoogle(() => ({ status: 404 }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await expect(api.addMessage(object.id, message)).resolves.toBe("missing");
  });

  it("other problems throw", async () => {
    const google = fakeGoogle(() => ({ status: 500, body: { error: { message: "boom" } } }));
    const api = new GoogleWalletApi(account, google.fetchImpl);
    await expect(api.addMessage(object.id, message)).rejects.toBeInstanceOf(GoogleApiError);
  });
});
