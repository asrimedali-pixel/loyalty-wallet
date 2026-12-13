import { getTranslations } from "next-intl/server";

import { AppLogo } from "@/components/brand/app-logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const SECTIONS = ["how", "benefits", "pricing", "faq"] as const;

/** Home page top bar: logo, section links (wide screens), language, login and the free-trial button. */
export async function LandingHeader() {
  const t = await getTranslations("Landing.nav");

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <AppLogo />
        <nav aria-label={t("menu")} className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          {SECTIONS.map((section) => (
            <a key={section} href={`#${section}`} className="transition-colors hover:text-gold-light">
              {t(section)}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Button asChild variant="ghost" size="sm" className="max-md:hidden">
            <Link href="/login" data-testid="landing-login">
              {t("login")}
            </Link>
          </Button>
          <Button asChild size="sm" className="max-sm:hidden">
            <Link href="/signup">{t("cta")}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
