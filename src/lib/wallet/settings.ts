import "server-only";

/**
 * Reads the Apple Wallet and Google Wallet settings (see .env.example).
 *
 * No settings at all  -> "test" mode: everything works, but the cards are
 *                         signed with a throwaway test certificate (Apple) or
 *                         not sent to Google. Good for trying the app.
 * All settings        -> "live" mode: real cards customers can add.
 * Some settings only  -> still "test" mode, and `problems` lists what is
 *                         missing or unreadable, so the dashboard can say so.
 *
 * Certificates and keys can be pasted as PEM text ("-----BEGIN ...") or as
 * base64 of that text (one line, easier to paste into Vercel).
 */

export type AppleCertificates = {
  wwdr: string;
  signerCert: string;
  signerKey: string;
  signerKeyPassphrase?: string;
};

export type AppleSettings =
  | { mode: "live"; passTypeId: string; teamId: string; certificates: AppleCertificates }
  | { mode: "test"; problems: string[] };

export type GoogleServiceAccount = { clientEmail: string; privateKey: string };

export type GoogleSettings =
  | { mode: "live"; issuerId: string; serviceAccount: GoogleServiceAccount }
  | { mode: "test"; problems: string[] };

export type WalletSettings = { apple: AppleSettings; google: GoogleSettings };

type Env = Record<string, string | undefined>;

const APPLE_REQUIRED = [
  "APPLE_PASS_TYPE_ID",
  "APPLE_TEAM_ID",
  "APPLE_PASS_CERT",
  "APPLE_PASS_KEY",
  "APPLE_WWDR_CERT",
] as const;

const GOOGLE_REQUIRED = ["GOOGLE_WALLET_ISSUER_ID", "GOOGLE_WALLET_SERVICE_ACCOUNT"] as const;

function value(env: Env, name: string): string | undefined {
  const raw = env[name]?.trim();
  return raw ? raw : undefined;
}

/**
 * PEM text, PEM with "\n" written as two characters, or base64 of PEM.
 * Extra lines that openssl prints before the PEM block ("Bag Attributes",
 * "subject=...") are dropped.
 */
export function decodePem(raw: string): string | null {
  let text = raw.trim();
  if (!text.includes("-----BEGIN")) {
    if (!/^[A-Za-z0-9+/=\s]+$/.test(text)) return null;
    text = Buffer.from(text, "base64").toString("utf8");
  }
  text = text.replace(/\\n/g, "\n").replace(/\r\n?/g, "\n");
  const start = text.indexOf("-----BEGIN ");
  const end = text.match(/-----END [A-Z0-9 ]+-----(?![\s\S]*-----END )/);
  if (start < 0 || !end || end.index === undefined) return null;
  text = text.slice(start, end.index + end[0].length);
  return /^-----BEGIN [A-Z0-9 ]+-----\n[\s\S]+\n-----END [A-Z0-9 ]+-----$/.test(text) ? `${text}\n` : null;
}

/** Which of these settings are filled in, and which are not. */
function presence(env: Env, names: readonly string[]) {
  const missing = names.filter((name) => !value(env, name));
  return { missing, none: missing.length === names.length };
}

export function readAppleSettings(env: Env): AppleSettings {
  const { missing, none } = presence(env, APPLE_REQUIRED);
  if (none) return { mode: "test", problems: [] };
  const problems = missing.map((name) => `${name} is missing`);

  const passTypeId = value(env, "APPLE_PASS_TYPE_ID");
  const teamId = value(env, "APPLE_TEAM_ID");
  if (passTypeId && !/^pass\.[A-Za-z0-9.-]+$/.test(passTypeId)) {
    problems.push("APPLE_PASS_TYPE_ID must look like pass.ma.yourcompany.loyalty");
  }
  if (teamId && !/^[A-Z0-9]{10}$/.test(teamId)) {
    problems.push("APPLE_TEAM_ID must be 10 letters/digits (Apple Developer → Membership)");
  }

  const pem = (name: string) => {
    const raw = value(env, name);
    if (!raw) return null;
    const decoded = decodePem(raw);
    if (!decoded) problems.push(`${name} is not a readable PEM file (or its base64)`);
    return decoded;
  };
  const signerCert = pem("APPLE_PASS_CERT");
  const signerKey = pem("APPLE_PASS_KEY");
  const wwdr = pem("APPLE_WWDR_CERT");

  if (problems.length || !passTypeId || !teamId || !signerCert || !signerKey || !wwdr) {
    return { mode: "test", problems };
  }
  return {
    mode: "live",
    passTypeId,
    teamId,
    certificates: { wwdr, signerCert, signerKey, signerKeyPassphrase: value(env, "APPLE_PASS_KEY_PASSPHRASE") },
  };
}

export function readGoogleSettings(env: Env): GoogleSettings {
  const { missing, none } = presence(env, GOOGLE_REQUIRED);
  if (none) return { mode: "test", problems: [] };
  const problems = missing.map((name) => `${name} is missing`);

  const issuerId = value(env, "GOOGLE_WALLET_ISSUER_ID");
  if (issuerId && !/^\d{10,25}$/.test(issuerId)) {
    problems.push("GOOGLE_WALLET_ISSUER_ID must be the number shown in the Google Pay & Wallet Console");
  }

  let serviceAccount: GoogleServiceAccount | null = null;
  const rawAccount = value(env, "GOOGLE_WALLET_SERVICE_ACCOUNT");
  if (rawAccount) {
    serviceAccount = parseServiceAccount(rawAccount);
    if (!serviceAccount) {
      problems.push("GOOGLE_WALLET_SERVICE_ACCOUNT is not the service account JSON file (or its base64)");
    }
  }

  if (problems.length || !issuerId || !serviceAccount) return { mode: "test", problems };
  return { mode: "live", issuerId, serviceAccount };
}

/** The JSON key file downloaded from Google Cloud, as text or base64. */
export function parseServiceAccount(raw: string): GoogleServiceAccount | null {
  const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  try {
    const json = JSON.parse(text) as { client_email?: unknown; private_key?: unknown };
    if (typeof json.client_email !== "string" || typeof json.private_key !== "string") return null;
    const privateKey = decodePem(json.private_key);
    return privateKey ? { clientEmail: json.client_email, privateKey } : null;
  } catch {
    return null;
  }
}

export function readWalletSettings(env: Env): WalletSettings {
  return { apple: readAppleSettings(env), google: readGoogleSettings(env) };
}

let cached: WalletSettings | undefined;

/** The settings of this server (read once). Server only. */
export function getWalletSettings(): WalletSettings {
  cached ??= readWalletSettings(process.env);
  return cached;
}
