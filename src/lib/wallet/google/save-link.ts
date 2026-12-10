import "server-only";

import { importPKCS8, SignJWT } from "jose";

import type { GoogleServiceAccount } from "../settings";

/**
 * The "Add to Google Wallet" link: https://pay.google.com/gp/v/save/{token}.
 * The token is the card's class + object, signed with your Google service
 * account key, so Google knows the card really comes from you.
 * https://developers.google.com/wallet/generic/web#create-the-jwt
 */
export async function googleSaveUrl(options: {
  serviceAccount: GoogleServiceAccount;
  origins: string[];
  loyaltyClass: object;
  loyaltyObject: object;
}): Promise<string> {
  const key = await importPKCS8(options.serviceAccount.privateKey, "RS256");
  const token = await new SignJWT({
    origins: options.origins,
    typ: "savetowallet",
    payload: { loyaltyClasses: [options.loyaltyClass], loyaltyObjects: [options.loyaltyObject] },
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(options.serviceAccount.clientEmail)
    .setAudience("google")
    .setIssuedAt()
    .sign(key);
  return `https://pay.google.com/gp/v/save/${token}`;
}
