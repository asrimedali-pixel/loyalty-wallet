import { defineRouting } from "next-intl/routing";

/**
 * Languages of the app.
 *
 * - "ar-MA" = Moroccan Darija in Arabic script (default). The "-MA" part gives
 *   Moroccan date formats ("10 دجنبر 2026") with normal 0-9 digits.
 * - "fr-MA" = French, with Moroccan date/number formats.
 *
 * Web addresses: Darija has no prefix (/dashboard), French uses /fr (/fr/dashboard).
 */
export const LOCALE_PREFIXES = {
  "ar-MA": "/ar",
  "fr-MA": "/fr",
} as const;

export const routing = defineRouting({
  locales: ["ar-MA", "fr-MA"],
  defaultLocale: "ar-MA",
  localePrefix: {
    mode: "as-needed",
    prefixes: LOCALE_PREFIXES,
  },
});

export type AppLocale = (typeof routing.locales)[number];

/** Short language code stored in the database ("ar" or "fr"). */
export function toLanguageCode(locale: AppLocale): "ar" | "fr" {
  return locale === "fr-MA" ? "fr" : "ar";
}

export function textDirection(locale: AppLocale): "rtl" | "ltr" {
  return locale === "ar-MA" ? "rtl" : "ltr";
}
