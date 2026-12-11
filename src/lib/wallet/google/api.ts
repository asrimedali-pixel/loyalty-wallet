import "server-only";

import { importPKCS8, SignJWT } from "jose";

import type { GoogleServiceAccount } from "../settings";
import type { GoogleMessage } from "./objects";

/**
 * Talks to the Google Wallet API with your service account:
 *  - creates the business's card design ("class") and each customer's card
 *    ("object") before the customer taps "Add to Google Wallet", so the link
 *    stays short;
 *  - updates them later (new stamps, new design).
 * https://developers.google.com/wallet/retail/loyalty-cards/rest
 */

export const WALLET_API = "https://walletobjects.googleapis.com/walletobjects/v1";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";
const TIMEOUT_MS = 8000;

export type GoogleResource = "loyaltyClass" | "loyaltyObject";

export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "GoogleApiError";
  }
}

type Fetch = typeof fetch;
type CachedToken = { value: string; expiresAt: number };

/** Access tokens last an hour; reuse them (per service account) while they're fresh. */
const tokenCache = new Map<string, CachedToken>();

export class GoogleWalletApi {
  constructor(
    private readonly account: GoogleServiceAccount,
    private readonly fetchImpl: Fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  /** Creates the class/object, or updates it if it already exists. */
  async upsert(kind: GoogleResource, resource: { id: string }): Promise<"created" | "updated"> {
    const created = await this.call("POST", `/${kind}`, resource);
    if (created.status < 300) return "created";
    if (created.status !== 409) throw this.error(kind, "insert", created);
    const updated = await this.call("PATCH", `/${kind}/${encodeURIComponent(resource.id)}`, resource);
    if (updated.status < 300) return "updated";
    throw this.error(kind, "update", updated);
  }

  /** Creates the class/object only if Google doesn't have it yet. */
  async insertIfMissing(kind: GoogleResource, resource: { id: string }): Promise<"created" | "exists"> {
    const created = await this.call("POST", `/${kind}`, resource);
    if (created.status < 300) return "created";
    if (created.status === 409) return "exists";
    throw this.error(kind, "insert", created);
  }

  /** Updates an existing class/object; "missing" if Google doesn't have it (never saved). */
  async patch(kind: GoogleResource, resource: { id: string }): Promise<"updated" | "missing"> {
    const response = await this.call("PATCH", `/${kind}/${encodeURIComponent(resource.id)}`, resource);
    if (response.status < 300) return "updated";
    if (response.status === 404) return "missing";
    throw this.error(kind, "update", response);
  }

  /**
   * Adds a message to a customer's card. With messageType "TEXT_AND_NOTIFY"
   * Google also shows it as a notification on the phone.
   * "missing" if Google doesn't have the card (never saved). A message with
   * the same id that is already there (a retry) counts as added.
   */
  async addMessage(objectId: string, message: GoogleMessage): Promise<"added" | "missing"> {
    const response = await this.call("POST", `/loyaltyObject/${encodeURIComponent(objectId)}/addMessage`, { message });
    if (response.status < 300 || response.status === 409) return "added";
    if (response.status === 404) return "missing";
    throw this.error("loyaltyObject", "addMessage", response);
  }

  private async call(method: string, path: string, body: unknown) {
    const response = await this.fetchImpl(`${WALLET_API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await this.accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { status: response.status, text: await response.text() };
  }

  private error(kind: string, action: string, response: { status: number; text: string }) {
    return new GoogleApiError(response.status, `Google Wallet ${kind} ${action} failed (${response.status}): ${response.text.slice(0, 300)}`);
  }

  /** OAuth: trade a short JWT signed with the service account key for an access token. */
  async accessToken(): Promise<string> {
    const cached = tokenCache.get(this.account.clientEmail);
    if (cached && cached.expiresAt > this.now() + 60_000) return cached.value;

    const key = await importPKCS8(this.account.privateKey, "RS256");
    const issuedAt = Math.floor(this.now() / 1000);
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(this.account.clientEmail)
      .setAudience(TOKEN_URL)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + 3600)
      .sign(key);

    const response = await this.fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await response.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown };
    if (!response.ok || typeof json.access_token !== "string") {
      throw new GoogleApiError(response.status, `Google sign-in failed (${response.status})`);
    }
    const lifetime = typeof json.expires_in === "number" ? json.expires_in : 3600;
    tokenCache.set(this.account.clientEmail, { value: json.access_token, expiresAt: this.now() + lifetime * 1000 });
    return json.access_token;
  }
}

/** Only for tests. */
export function clearGoogleTokenCache() {
  tokenCache.clear();
}
