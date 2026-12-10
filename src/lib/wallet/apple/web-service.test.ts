import { describe, expect, it, vi } from "vitest";

import type { WalletCardData } from "../card-content";
import type { AppleSettings } from "../settings";
import { sampleCard } from "../test-fixtures";
import { getTestCertificates } from "./test-certificates";
import {
  appleAuthToken,
  latestPass,
  listUpdatedSerials,
  logMessages,
  registerDevice,
  unregisterDevice,
  type PassKitContext,
  type PassKitStore,
} from "./web-service";

const passTypeId = "pass.ma.yamouri.loyalty";
const serial = "0a1b2c3d4e5f60718293a4b5c6d7e8f9";
const token = "c".repeat(48);
const deviceId = "a1b2c3d4e5f6";
const pushToken = "ab".repeat(32);

const live: AppleSettings = { mode: "live", passTypeId, teamId: "AB12CD34EF", certificates: getTestCertificates() };

/** A pretend database: one card (serial + token), remembers registrations. */
function fakeStore(card: WalletCardData | null = sampleCard()) {
  const devices = new Set<string>();
  const store: PassKitStore = {
    register: vi.fn(async (s, t, d, p) => {
      if (s !== serial || t !== token) return "unauthorized" as const;
      if (!/^[0-9a-f]{16,}$/i.test(p)) return "invalid" as const;
      if (devices.has(d)) return "exists" as const;
      devices.add(d);
      return "created" as const;
    }),
    // Like the database: true whenever the card's secret is right (removing twice is fine).
    unregister: vi.fn(async (s, t, d) => {
      if (s !== serial || t !== token) return false;
      devices.delete(d);
      return true;
    }),
    updatedSerials: vi.fn(async (_d, since) =>
      since !== null && since >= 1_765_000_000_000_000 ? [] : [{ serial_number: serial, version: 1_765_000_000_000_000 }],
    ),
    card: vi.fn(async (s, t) => (s === serial && t === token ? card : null)),
  };
  return store;
}

function context(store = fakeStore(), settings: AppleSettings = live): PassKitContext {
  return { settings, siteUrl: "https://yamouri.ma", store };
}

function request(method: string, body?: unknown, auth: string | null = `ApplePass ${token}`) {
  return new Request("https://yamouri.ma/api/passkit/v1/x", {
    method,
    headers: auth ? { authorization: auth } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const params = { deviceId, passTypeId, serial };

describe("Apple web service", () => {
  it("reads the card's secret from the Authorization header", () => {
    expect(appleAuthToken(`ApplePass ${token}`)).toBe(token);
    expect(appleAuthToken(`Bearer ${token}`)).toBeNull();
    expect(appleAuthToken("ApplePass short")).toBeNull();
    expect(appleAuthToken(null)).toBeNull();
  });

  it("registers an iPhone: 201 the first time, 200 after that", async () => {
    const passKit = context();
    expect((await registerDevice(passKit, params, request("POST", { pushToken }))).status).toBe(201);
    expect((await registerDevice(passKit, params, request("POST", { pushToken }))).status).toBe(200);
    expect(passKit.store.register).toHaveBeenCalledWith(serial, token, deviceId, pushToken);
  });

  it("refuses a wrong secret (401) and a bad body or device (400)", async () => {
    const passKit = context();
    const wrong = request("POST", { pushToken }, `ApplePass ${"d".repeat(48)}`);
    expect((await registerDevice(passKit, params, wrong)).status).toBe(401);
    expect((await registerDevice(passKit, params, request("POST", { pushToken }, null))).status).toBe(401);
    expect((await registerDevice(passKit, params, request("POST", {}))).status).toBe(400);
    expect((await registerDevice(passKit, params, request("POST", { pushToken: "zz" }))).status).toBe(400);
    const badDevice = { ...params, deviceId: "../etc" };
    expect((await registerDevice(passKit, badDevice, request("POST", { pushToken }))).status).toBe(400);
  });

  it("answers 404 for another pass type, or while Apple Wallet is in test mode", async () => {
    const other = { ...params, passTypeId: "pass.com.someone.else" };
    expect((await registerDevice(context(), other, request("POST", { pushToken }))).status).toBe(404);

    const testMode = context(fakeStore(), { mode: "test", problems: [] });
    expect((await registerDevice(testMode, params, request("POST", { pushToken }))).status).toBe(404);
    expect((await latestPass(testMode, params, request("GET"))).status).toBe(404);
    expect(testMode.store.register).not.toHaveBeenCalled();
  });

  it("forgets an iPhone when the card is removed (only with the card's secret)", async () => {
    const passKit = context();
    await registerDevice(passKit, params, request("POST", { pushToken }));
    const wrong = request("DELETE", undefined, `ApplePass ${"d".repeat(48)}`);
    expect((await unregisterDevice(passKit, params, wrong)).status).toBe(401);
    expect((await unregisterDevice(passKit, params, request("DELETE"))).status).toBe(200);
    expect((await unregisterDevice(passKit, params, request("DELETE"))).status).toBe(200);
    expect((await registerDevice(passKit, params, request("POST", { pushToken }))).status).toBe(201);
  });

  it("lists the cards that changed, with the newest version as lastUpdated", async () => {
    const passKit = context();
    const url = new URL(`https://yamouri.ma/api/passkit/v1/devices/${deviceId}/registrations/${passTypeId}`);
    const all = await listUpdatedSerials(passKit, params, url);
    expect(all.status).toBe(200);
    expect(await all.json()).toEqual({ serialNumbers: [serial], lastUpdated: "1765000000000000" });
    expect(passKit.store.updatedSerials).toHaveBeenLastCalledWith(deviceId, null);

    url.searchParams.set("passesUpdatedSince", "1765000000000000");
    expect((await listUpdatedSerials(passKit, params, url)).status).toBe(204);
    expect(passKit.store.updatedSerials).toHaveBeenLastCalledWith(deviceId, 1_765_000_000_000_000);

    url.searchParams.set("passesUpdatedSince", "yesterday");
    await listUpdatedSerials(passKit, params, url);
    expect(passKit.store.updatedSerials).toHaveBeenLastCalledWith(deviceId, null);
  });

  it("sends the newest card to an iPhone that holds the secret", async () => {
    const passKit = context();
    const build = vi.fn(async () => Buffer.from("PKPASS"));
    const response = await latestPass(passKit, params, request("GET"), build);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/vnd.apple.pkpass");
    expect(response.headers.get("last-modified")).toBe(new Date(sampleCard().updated_at).toUTCString());
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe("PKPASS");
    expect(build).toHaveBeenCalledWith(sampleCard(), {
      siteUrl: "https://yamouri.ma",
      settings: live,
      authenticationToken: token,
    });

    const wrong = request("GET", undefined, `ApplePass ${"d".repeat(48)}`);
    expect((await latestPass(passKit, params, wrong, build)).status).toBe(401);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it("keeps a short copy of the iPhone's error messages", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const logs = Array.from({ length: 12 }, (_, i) => `problem ${i} ${"x".repeat(400)}`);
    expect((await logMessages(request("POST", { logs }))).status).toBe(200);
    expect(warn).toHaveBeenCalledTimes(10);
    expect(String(warn.mock.calls[0][1]).length).toBe(300);
    expect((await logMessages(request("POST", "nonsense"))).status).toBe(200);
    warn.mockRestore();
  });
});
