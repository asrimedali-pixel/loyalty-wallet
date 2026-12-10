import "server-only";

import { importPKCS8, SignJWT } from "jose";

import type { GoogleServiceAccount } from "../settings";

/**
 * The "Add to Google Wallet" link: https://pay.google.com/gp/v/save/{token}.
 * The token is signed with your Google service account key, so Google knows
 * the card really comes from you. It carries either:
 *  - just the card's id, when the card was already created through the API
 *    (short link, the normal case), or
 *  - the whole card design + card (long link, used if the API was unreachable).
 * https://developers.google.com/wallet/retail/loyalty-cards/use-cases/jwt
 */
export type SavePayload = {
  loyaltyClasses?: object[];
  loyaltyObjects: object[];
};

export async function googleSaveUrl(options: {
  serviceAccount: GoogleServiceAccount;
  origins: string[];
  payload: SavePayload;
}): Promise<string> {
  const key = await importPKCS8(options.serviceAccount.privateKey, "RS256");
  const token = await new SignJWT({
    origins: options.origins,
    typ: "savetowallet",
    payload: options.payload,
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(options.serviceAccount.clientEmail)
    .setAudience("google")
    .setIssuedAt()
    .sign(key);
  return `https://pay.google.com/gp/v/save/${token}`;
}
