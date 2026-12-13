import { useTranslations } from "next-intl";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-24 text-center">
        <p className="font-heading text-8xl font-bold text-gold-gradient ltr-text">404</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <Button asChild size="lg">
          <Link href="/">{t("back")}</Link>
        </Button>
      </main>
    </div>
  );
}
