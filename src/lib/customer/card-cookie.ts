/**
 * After joining, the customer's browser keeps a cookie that proves "this is my
 * card": the card's serial number + its secret token. One cookie per business,
 * so the same phone can hold cards from several shops.
 *
 * The cookie cannot be read by page scripts (httpOnly), and the token is never
 * shown on screen or put in the QR code.
 */

export type CardKey = { serial: string; token: string };

const SERIAL = /^[0-9a-f]{32}$/;
const TOKEN = /^[0-9a-f]{48}$/;

/** About 400 days: the longest browsers allow. */
export const CARD_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export function cardCookieName(slug: string): string {
  return `ymr_card_${slug}`;
}

export function encodeCardKey({ serial, token }: CardKey): string {
  return `${serial}.${token}`;
}

/** Returns null for anything that is not exactly "serial.token". */
export function decodeCardKey(value: string | undefined | null): CardKey | null {
  if (!value) return null;
  const [serial, token, extra] = value.split(".");
  if (extra !== undefined || !SERIAL.test(serial ?? "") || !TOKEN.test(token ?? "")) return null;
  return { serial, token };
}
