/**
 * Turns what a customer types into one standard phone format (+212612345678),
 * so "06 12 34 56 78", "+212 6 12 34 56 78" and "٠٦١٢٣٤٥٦٧٨" are all the same
 * customer. Returns null when it is not a phone number.
 *
 * Moroccan numbers: 9 digits after +212, starting with 5 (landline),
 * 6 or 7 (mobile). Foreign numbers are accepted when written with + or 00.
 */
export function normalizePhone(input: string): string | null {
  let value = toLatinDigits(input).replace(/[\s\-.()‎‏]/g, "");
  if (value.startsWith("00")) value = `+${value.slice(2)}`;

  if (value.startsWith("+")) {
    const digits = value.slice(1);
    if (!/^\d+$/.test(digits)) return null;
    if (digits.startsWith("212")) return moroccan(digits.slice(3));
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }

  if (!/^\d+$/.test(value)) return null;
  if (value.startsWith("212") && value.length >= 12) return moroccan(value.slice(3));
  return moroccan(value);
}

/** "0612345678", "612345678" (and "0" after +212 by mistake) -> "+212612345678". */
function moroccan(national: string): string | null {
  const digits = national.startsWith("0") ? national.slice(1) : national;
  return /^[5-7]\d{8}$/.test(digits) ? `+212${digits}` : null;
}

/** Arabic keyboards type ٠١٢٣٤٥٦٧٨٩ (or ۰۱۲۳۴۵۶۷۸۹); turn them into 0-9. */
export function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (char) =>
    String((char.charCodeAt(0) & 0xf) % 10),
  );
}
