import type { routing } from "@/i18n/routing";
import type messages from "../messages/ar.json";

// Makes t("some.key") type-checked: a typo in a translation key is an error.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
