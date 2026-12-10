import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

import { routing, type AppLocale } from "./routing";

// Translation files live in /messages. ar.json = Darija, fr.json = French.
const messageLoaders = {
  "ar-MA": () => import("../../messages/ar.json").then((module) => module.default),
  "fr-MA": () => import("../../messages/fr.json").then((module) => module.default),
} satisfies Record<AppLocale, unknown>;

export default getRequestConfig(async ({ locale: requested }) => {
  // An explicit locale (getTranslations({ locale })) wins; otherwise use the
  // language from the address (the [locale] folder).
  const candidate = requested ?? (await rootLocale());
  const locale: AppLocale = hasLocale(routing.locales, candidate)
    ? candidate
    : routing.defaultLocale;

  return {
    locale,
    messages: await messageLoaders[locale](),
    timeZone: "Africa/Casablanca",
  };
});
