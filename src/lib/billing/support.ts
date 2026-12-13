/**
 * How a blocked business can reach you to renew. Both settings are optional
 * (.env.local / Vercel): SUPPORT_WHATSAPP (e.g. +212 6 12 34 56 78) and
 * SUPPORT_EMAIL. Wrong values are ignored, so the page never breaks.
 */

import { normalizePhone } from "@/lib/validation/phone";

export type SupportContact = {
  /** https://wa.me/212612345678 */
  whatsappUrl: string | null;
  /** +212612345678 */
  phone: string | null;
  email: string | null;
};

export function supportContact(values: { whatsapp?: string; email?: string }): SupportContact {
  const phone = values.whatsapp ? normalizePhone(values.whatsapp) : null;
  const email = values.email?.trim() ?? "";
  return {
    whatsappUrl: phone ? `https://wa.me/${phone.slice(1)}` : null,
    phone,
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
  };
}

/** Server only: reads the settings. */
export function getSupportContact(): SupportContact {
  return supportContact({ whatsapp: process.env.SUPPORT_WHATSAPP, email: process.env.SUPPORT_EMAIL });
}

/** The WhatsApp link with a message already typed in: https://wa.me/212…?text=… */
export function whatsappWithMessage(whatsappUrl: string, message: string): string {
  return `${whatsappUrl}?text=${encodeURIComponent(message)}`;
}
