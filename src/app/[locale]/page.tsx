import { BellRing, ChartNoAxesColumn, ScanLine } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { WalletCardPreview } from "@/components/card-preview/wallet-card-preview";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Public home page (marketing). Fully static: built once, served instantly. */
export default async function LandingPage() {
  const t = await getTranslations("Landing");
  const tCategories = await getTranslations("Categories");

  const features = [
    { key: "scan", icon: ScanLine },
    { key: "notify", icon: BellRing },
    { key: "stats", icon: ChartNoAxesColumn },
  ] as const;

  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader />

      <main className="mx-auto grid max-w-5xl gap-12 px-4 pt-6 pb-20 md:grid-cols-2 md:items-center md:pt-16">
        <section className="space-y-6">
          <span className="inline-flex rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">
            {t("badge")}
          </span>
          <h1 className="text-4xl leading-tight font-bold text-balance md:text-5xl">{t("title")}</h1>
          <p className="text-lg text-muted-foreground text-pretty">{t("subtitle")}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="xl">
              <Link href="/login">{t("cta")}</Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link href="/login">{t("login")}</Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{t("trial")}</p>
        </section>

        <div className="mx-auto w-full max-w-sm rotate-[-3deg] transition-transform hover:rotate-0">
          <WalletCardPreview
            businessName="Salon Yasmine"
            brandColor="#DB2777"
            cardTitle={tCategories("beauty_salon")}
            stampsRequired={10}
            stampsFilled={7}
            rewardText="Brushing 🎁"
          />
        </div>

        <section className="grid gap-4 md:col-span-2 md:grid-cols-3">
          {features.map(({ key, icon: Icon }) => (
            <div key={key} className="rounded-3xl border bg-card/80 p-6 shadow-sm backdrop-blur">
              <span className="mb-4 grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <h2 className="mb-1 font-bold">{t(`features.${key}.title`)}</h2>
              <p className="text-sm text-muted-foreground">{t(`features.${key}.text`)}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
