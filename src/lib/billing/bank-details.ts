/**
 * Bank account for manual payments (bank transfer), shown ONLY on the
 * logged-in owner's "pay my subscription" page (/dashboard/pay), never on the
 * public pages. Read from the settings (.env.local / Vercel), never written
 * in the code:
 *   PAYMENT_HOLDER  account holder        PAYMENT_BANK   bank name
 *   PAYMENT_RIB     Moroccan RIB (24 digits)
 *   PAYMENT_IBAN    IBAN                  PAYMENT_SWIFT  SWIFT / BIC code
 * Every setting is optional: empty ones are simply not shown.
 */

export type BankDetails = {
  holder: string | null;
  bank: string | null;
  /** As written in the settings (spaces kept, for reading). */
  rib: string | null;
  /** Grouped by 4 for reading: "MA64 0111 1000 …". */
  iban: string | null;
  swift: string | null;
};

const MAX_LENGTH = 120;

function clean(value: string | undefined): string | null {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";
  return text && text.length <= MAX_LENGTH ? text : null;
}

/** The text to copy: no spaces ("0111 1000 …" → "01111000…"). */
export function compact(value: string): string {
  return value.replace(/\s+/g, "");
}

export function bankDetails(values: {
  holder?: string;
  bank?: string;
  rib?: string;
  iban?: string;
  swift?: string;
}): BankDetails {
  const iban = clean(values.iban);
  const swift = clean(values.swift);
  return {
    holder: clean(values.holder),
    bank: clean(values.bank),
    rib: clean(values.rib),
    iban: iban ? compact(iban).toUpperCase().replace(/(.{4})(?=.)/g, "$1 ") : null,
    swift: swift ? compact(swift).toUpperCase() : null,
  };
}

/** True when there is at least an account number to send money to. */
export function canReceiveTransfers(details: BankDetails): boolean {
  return Boolean(details.rib || details.iban);
}

/** Server only: reads the settings. */
export function getBankDetails(): BankDetails {
  return bankDetails({
    holder: process.env.PAYMENT_HOLDER,
    bank: process.env.PAYMENT_BANK,
    rib: process.env.PAYMENT_RIB,
    iban: process.env.PAYMENT_IBAN,
    swift: process.env.PAYMENT_SWIFT,
  });
}
