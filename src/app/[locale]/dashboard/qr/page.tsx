import { ArrowLeft, Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { QrCode } from "@/components/card-preview/qr-code";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cardColors } from "@/lib/colors";
import { getSiteUrl, publicPageUrl } from "@/lib/env";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import { requireMerchant } from "../merchant-gate";
import { PrintButton } from "./print-button";

/**
 * Printable A4 poster for the counter: the QR code that opens the business's
 * page, with short instructions in Darija AND French (customers read either).
 */
export default function QrPosterPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-[40rem] max-w-xl animate-pulse rounded-3xl bg-muted" />}>
      <QrPosterContent />
    </Suspense>
  );
}

async function QrPosterContent() {
  const { role, merchant, program } = await requireMerchant();
  const t = await getTranslations("QrPoster");
  const tCommon = await getTranslations("Common");
  const tDashboard = await getTranslations("Dashboard");
  if (role !== "owner") {
    return <p className="rounded-3xl border bg-card p-6 text-center">{tDashboard("staffNotice")}</p>;
  }

  const url = publicPageUrl(getSiteUrl(), merchant.slug, merchant.default_locale);
  const logoUrl = trustedLogoUrl(merchant.logo_url);
  const { background, foreground } = cardColors(merchant.brand_color);
  const languages = [
    { locale: "ar-MA" as const, dir: "rtl" as const, t: await getTranslations({ locale: "ar-MA", namespace: "QrPoster" }) },
    { locale: "fr-MA" as const, dir: "ltr" as const, t: await getTranslations({ locale: "fr-MA", namespace: "QrPoster" }) },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4 print:hidden">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tCommon("back")}
        </Link>
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("pageTitle")}</h1>
          <p className="text-muted-foreground">{t("pageSubtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PrintButton label={t("print")} />
          <Button asChild variant="outline">
            <a href={`/api/qr/${merchant.slug}?format=png`} download data-testid="download-qr-png">
              <Download aria-hidden />
              {t("downloadPng")}
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={`/api/qr/${merchant.slug}?format=svg`} download>
              <Download aria-hidden />
              {t("downloadSvg")}
            </a>
          </Button>
        </div>
      </div>

      {/* The poster itself. On paper it fills an A4 page. */}
      <article
        className="mx-auto flex max-w-xl flex-col overflow-hidden rounded-3xl border bg-white text-gray-900 shadow-xl [print-color-adjust:exact] print:max-w-none print:rounded-none print:border-0 print:shadow-none"
        data-testid="qr-poster"
      >
        <header
          className="flex items-center justify-center gap-4 px-8 py-7"
          style={{ backgroundColor: background, color: foreground }}
        >
          {logoUrl && (
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo from our own storage */}
              <img src={logoUrl} alt="" className="size-full object-contain" />
            </span>
          )}
          <span className="text-3xl font-bold">
            <bdi>{merchant.name}</bdi>
          </span>
        </header>

        <div className="flex flex-col items-center gap-6 px-8 py-8 text-center">
          <div className="space-y-1">
            {languages.map(({ locale, dir, t: tl }) => (
              <p key={locale} lang={locale} dir={dir} className="text-2xl leading-snug font-bold">
                {tl("scanTitle")}
              </p>
            ))}
          </div>

          <div className="rounded-3xl border-4 p-4" style={{ borderColor: background }}>
            <QrCode value={url} size={260} />
          </div>

          <div className="space-y-1 text-sm text-gray-600">
            {languages.map(({ locale, dir, t: tl }) => (
              <p key={locale} lang={locale} dir={dir}>
                {tl("scanText")}
              </p>
            ))}
          </div>

          {program && (
            <div
              className="w-full space-y-1 rounded-2xl px-5 py-4 text-lg font-bold"
              style={{ backgroundColor: `color-mix(in srgb, ${background} 12%, white)` }}
            >
              {languages.map(({ locale, dir, t: tl }) => (
                <p key={locale} lang={locale} dir={dir}>
                  🎁{" "}
                  {tl.rich("rewardLine", {
                    count: program.stamps_required,
                    reward: program.reward_text,
                    bdi: (chunks) => <bdi>{chunks}</bdi>,
                  })}
                </p>
              ))}
            </div>
          )}

          <ol className="grid w-full grid-cols-3 gap-3 text-sm">
            {(["step1", "step2", "step3"] as const).map((step, index) => (
              <li key={step} className="flex flex-col items-center gap-2 rounded-2xl bg-gray-50 p-3">
                <span
                  className="grid size-8 place-items-center rounded-full font-bold"
                  style={{ backgroundColor: background, color: foreground }}
                >
                  {index + 1}
                </span>
                {languages.map(({ locale, dir, t: tl }) => (
                  <span key={locale} lang={locale} dir={dir} className="leading-tight">
                    {tl(step)}
                  </span>
                ))}
              </li>
            ))}
          </ol>

          <p className="text-sm text-gray-500" dir="ltr">
            <span dir="rtl" lang="ar-MA">
              {languages[0].t("orVisit")}
            </span>{" "}
            <span className="font-mono font-semibold text-gray-800">{url.replace(/^https?:\/\//, "")}</span>
          </p>
        </div>
      </article>
    </div>
  );
}
