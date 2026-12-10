import "server-only";

import { connect, constants, type ClientHttp2Session } from "node:http2";

import type { AppleCertificates } from "../settings";

/**
 * Tells iPhones "this card changed, download it again" (Apple Push
 * Notification service, APNs). Apple's rules for Wallet cards:
 *  - same certificate + key that sign the cards,
 *  - production server only (the test server never delivers card updates),
 *  - an empty JSON message "{}"; the iPhone then asks our web service for the card,
 *  - forget a device when Apple says its push token is no longer valid.
 * https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
 */

export const APNS_ORIGIN = "https://api.push.apple.com";

export type ApnsReport = {
  sent: number;
  /** Tokens Apple rejected for good (card deleted, app removed): remove them. */
  invalidTokens: string[];
  failed: number;
};

export type ApnsOptions = {
  passTypeId: string;
  certificates: AppleCertificates;
  /** Only for tests: a local stand-in for Apple's server. */
  origin?: string;
  ca?: string;
  timeoutMs?: number;
};

const PUSH_TOKEN = /^[A-Fa-f0-9]{16,200}$/;
/** Answers that mean "this token will never work again". */
const DEAD_TOKEN_REASONS = new Set(["BadDeviceToken", "DeviceTokenNotForTopic", "Unregistered", "ExpiredToken"]);
/** Pushes sent at the same time on one connection (Apple allows more). */
const BATCH_SIZE = 100;

type PushOutcome = "sent" | "invalid" | "failed";

export async function sendPassUpdates(tokens: string[], options: ApnsOptions): Promise<ApnsReport> {
  const unique = [...new Set(tokens)].filter((token) => PUSH_TOKEN.test(token));
  const report: ApnsReport = { sent: 0, invalidTokens: [], failed: 0 };
  if (unique.length === 0) return report;

  const { certificates } = options;
  const session = connect(options.origin ?? APNS_ORIGIN, {
    cert: certificates.signerCert,
    key: certificates.signerKey,
    passphrase: certificates.signerKeyPassphrase,
    ca: options.ca,
  });
  // Connection problems are reported per push below; don't crash the server.
  session.on("error", (error) => console.error("Apple push connection error:", error.message));

  try {
    for (let start = 0; start < unique.length; start += BATCH_SIZE) {
      const batch = unique.slice(start, start + BATCH_SIZE);
      const outcomes = await Promise.all(
        batch.map((token) => pushOne(session, token, options.passTypeId, options.timeoutMs ?? 10_000)),
      );
      outcomes.forEach((outcome, index) => {
        if (outcome === "sent") report.sent += 1;
        else if (outcome === "invalid") report.invalidTokens.push(batch[index]);
        else report.failed += 1;
      });
    }
  } finally {
    session.close();
  }
  return report;
}

function pushOne(session: ClientHttp2Session, token: string, topic: string, timeoutMs: number): Promise<PushOutcome> {
  return new Promise((resolve) => {
    let status = 0;
    let body = "";
    let settled = false;
    const finish = (outcome: PushOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    let request;
    try {
      request = session.request({
        ":method": "POST",
        ":path": `/3/device/${token}`,
        "apns-topic": topic,
        "content-type": "application/json",
      });
    } catch (error) {
      console.error("Apple push could not start:", (error as Error).message);
      finish("failed");
      return;
    }

    request.setEncoding("utf8");
    request.setTimeout(timeoutMs, () => {
      request.close(constants.NGHTTP2_CANCEL);
      finish("failed");
    });
    request.on("response", (headers) => {
      status = Number(headers[":status"]);
    });
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => {
      if (status === 200) return finish("sent");
      const reason = apnsReason(body);
      if (status === 410 || DEAD_TOKEN_REASONS.has(reason)) return finish("invalid");
      console.error(`Apple push refused (${status} ${reason})`);
      finish("failed");
    });
    request.on("error", (error) => {
      console.error("Apple push error:", error.message);
      finish("failed");
    });
    request.end("{}");
  });
}

function apnsReason(body: string): string {
  try {
    const reason = (JSON.parse(body) as { reason?: unknown }).reason;
    return typeof reason === "string" ? reason : "";
  } catch {
    return "";
  }
}
