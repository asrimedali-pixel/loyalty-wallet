import "server-only";

import type { WalletCardData } from "../card-content";
import type { AppleSettings } from "../settings";
import { buildApplePass } from "./build-pass";

/**
 * Apple Wallet's "web service": the addresses an iPhone calls for a card that
 * has a webServiceURL (live cards only). Paths are relative to
 * https://yoursite/api/passkit
 *
 *   POST   /v1/devices/{device}/registrations/{passType}/{serial}  "send me updates"
 *   DELETE /v1/devices/{device}/registrations/{passType}/{serial}  "card removed"
 *   GET    /v1/devices/{device}/registrations/{passType}?passesUpdatedSince=…
 *                                                                  "which cards changed?"
 *   GET    /v1/passes/{passType}/{serial}                          "the new card please"
 *   POST   /v1/log                                                 error messages from iPhones
 *
 * The iPhone proves it holds the card with "Authorization: ApplePass {token}"
 * (the card's secret token, inside the card itself).
 * https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
 */

/** The database calls the web service needs (see the Phase 3 migration). */
export type PassKitStore = {
  register(serial: string, token: string, deviceId: string, pushToken: string): Promise<
    "created" | "exists" | "unauthorized" | "invalid"
  >;
  unregister(serial: string, token: string, deviceId: string): Promise<boolean>;
  updatedSerials(deviceId: string, since: number | null): Promise<{ serial_number: string; version: number }[]>;
  card(serial: string, token: string): Promise<WalletCardData | null>;
};

export type PassKitContext = {
  settings: AppleSettings;
  siteUrl: string;
  store: PassKitStore;
};

const SERIAL = /^[0-9a-f]{32}$/;
const DEVICE = /^[A-Za-z0-9._-]{1,128}$/;
const TOKEN = /^[0-9a-f]{32,64}$/;

/** "ApplePass abc123" -> "abc123" */
export function appleAuthToken(header: string | null): string | null {
  const match = /^ApplePass ([0-9a-f]{32,64})$/.exec(header?.trim() ?? "");
  return match ? match[1] : null;
}

function status(code: number, body?: string): Response {
  return new Response(body ?? null, { status: code, headers: { "Cache-Control": "no-store" } });
}

/** Our cards only, and only when Apple Wallet is set up for real. */
function isOurPassType(context: PassKitContext, passTypeId: string): boolean {
  return context.settings.mode === "live" && passTypeId === context.settings.passTypeId;
}

export async function registerDevice(
  context: PassKitContext,
  params: { deviceId: string; passTypeId: string; serial: string },
  request: Request,
): Promise<Response> {
  if (!isOurPassType(context, params.passTypeId)) return status(404);
  const token = appleAuthToken(request.headers.get("authorization"));
  if (!token || !SERIAL.test(params.serial)) return status(401);
  if (!DEVICE.test(params.deviceId)) return status(400);

  const body = (await request.json().catch(() => null)) as { pushToken?: unknown } | null;
  if (typeof body?.pushToken !== "string") return status(400);

  const result = await context.store.register(params.serial, token, params.deviceId, body.pushToken);
  if (result === "created") return status(201);
  if (result === "exists") return status(200);
  if (result === "unauthorized") return status(401);
  return status(400);
}

export async function unregisterDevice(
  context: PassKitContext,
  params: { deviceId: string; passTypeId: string; serial: string },
  request: Request,
): Promise<Response> {
  if (!isOurPassType(context, params.passTypeId)) return status(404);
  const token = appleAuthToken(request.headers.get("authorization"));
  if (!token || !SERIAL.test(params.serial) || !DEVICE.test(params.deviceId)) return status(401);
  return status((await context.store.unregister(params.serial, token, params.deviceId)) ? 200 : 401);
}

export async function listUpdatedSerials(
  context: PassKitContext,
  params: { deviceId: string; passTypeId: string },
  url: URL,
): Promise<Response> {
  if (!isOurPassType(context, params.passTypeId)) return status(404);
  if (!DEVICE.test(params.deviceId)) return status(404);
  const since = url.searchParams.get("passesUpdatedSince");
  const sinceVersion = since && /^\d{1,19}$/.test(since) ? Number(since) : null;

  const cards = await context.store.updatedSerials(params.deviceId, sinceVersion);
  if (cards.length === 0) return status(204);
  const lastUpdated = Math.max(...cards.map((card) => card.version));
  return Response.json(
    { serialNumbers: cards.map((card) => card.serial_number), lastUpdated: String(lastUpdated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function latestPass(
  context: PassKitContext,
  params: { passTypeId: string; serial: string },
  request: Request,
  build: typeof buildApplePass = buildApplePass,
): Promise<Response> {
  if (!isOurPassType(context, params.passTypeId)) return status(404);
  const token = appleAuthToken(request.headers.get("authorization"));
  if (!token || !TOKEN.test(token) || !SERIAL.test(params.serial)) return status(401);

  const card = await context.store.card(params.serial, token);
  if (!card) return status(401);

  // Always the full, current card (no "304 Not Modified"): simple and never stale.
  const pass = await build(card, { siteUrl: context.siteUrl, settings: context.settings, authenticationToken: token });
  return new Response(new Uint8Array(pass), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Last-Modified": new Date(card.updated_at).toUTCString(),
      "Cache-Control": "no-store",
    },
  });
}

/** iPhones report problems with our cards here; we keep a short copy in the server logs. */
export async function logMessages(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { logs?: unknown } | null;
  const logs = Array.isArray(body?.logs) ? body.logs.slice(0, 10) : [];
  for (const entry of logs) console.warn("Apple Wallet log:", String(entry).slice(0, 300));
  return status(200);
}
