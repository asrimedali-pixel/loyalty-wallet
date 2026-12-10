"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Two small buttons to switch between Darija and French on the same page. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("Common");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("language")}
      className={cn("flex rounded-full border bg-card/80 p-1 text-sm shadow-xs backdrop-blur", className)}
    >
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          lang={locale}
          aria-current={locale === current ? "true" : undefined}
          className={cn(
            "rounded-full px-3 py-1.5 font-medium transition-colors",
            locale === current
              ? "bg-brand text-brand-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(`languages.${locale}`)}
        </Link>
      ))}
    </nav>
  );
}
