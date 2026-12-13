import { getTranslations } from "next-intl/server";

import { AppLogo } from "@/components/brand/app-logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Link } from "@/i18n/navigation";

/** Simple footer: logo, a few links, language switch. */
export async function LandingFooter() {
  const t = await getTranslations("Landing");

  return (
    <footer className="border-t border-white/[0.06] px-4 pt-14 pb-28 sm:px-6 sm:pb-14">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-[minmax(0,2fr)_1fr_1fr]">
        <div className="space-y-4">
          <AppLogo />
          <p className="max-w-xs text-sm text-muted-foreground">{t("footer.tagline")}</p>
          <LanguageSwitcher className="w-fit" />
        </div>
        <nav aria-label={t("footer.product")} className="space-y-3 text-sm">
          <p className="font-semibold text-silver">{t("footer.product")}</p>
          <a href="#how" className="block text-muted-foreground hover:text-gold-light">
            {t("nav.how")}
          </a>
          <a href="#pricing" className="block text-muted-foreground hover:text-gold-light">
            {t("nav.pricing")}
          </a>
          <a href="#faq" className="block text-muted-foreground hover:text-gold-light">
            {t("nav.faq")}
          </a>
        </nav>
        <nav aria-label={t("footer.account")} className="space-y-3 text-sm">
          <p className="font-semibold text-silver">{t("footer.account")}</p>
          <Link href="/signup" className="block text-muted-foreground hover:text-gold-light">
            {t("footer.signup")}
          </Link>
          <Link href="/login" className="block text-muted-foreground hover:text-gold-light">
            {t("footer.login")}
          </Link>
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-muted-foreground">
        <p>
          © <span lang="fr">Yamouri</span> · {t("footer.rights")}
        </p>
        <p>{t("footer.made")} 🇲🇦</p>
      </div>
    </footer>
  );
}
