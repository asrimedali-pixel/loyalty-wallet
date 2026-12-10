import { normalizePhone } from "@/lib/validation/phone";

/**
 * What the staff member scanned or typed to find a customer's card:
 *   - the code inside the QR (32 characters, e.g. "0a1b2c3d…")
 *   - the card number printed under the QR ("0A1B-2C3D")
 *   - the customer's phone number ("06 12 34 56 78")
 */
export type CardQuery =
  | { kind: "serial"; serial: string }
  | { kind: "cardNumber"; cardNumber: string }
  | { kind: "phone"; phone: string };

const SERIAL = /^[0-9a-f]{32}$/;
const CARD_NUMBER = /^[0-9a-f]{8}$/;

export function parseCardQuery(input: string): CardQuery | null {
  const compact = input.trim().replace(/[\s\-‐–—]/g, "").toLowerCase();
  if (SERIAL.test(compact)) return { kind: "serial", serial: compact };
  if (CARD_NUMBER.test(compact)) return { kind: "cardNumber", cardNumber: compact };
  const phone = normalizePhone(input);
  return phone ? { kind: "phone", phone } : null;
}

/** A QR code from one of our cards contains only the 32-character code. */
export function serialFromQr(text: string): string | null {
  const value = text.trim().toLowerCase();
  return SERIAL.test(value) ? value : null;
}
