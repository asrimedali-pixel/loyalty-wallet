import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LoginLinkForwarder } from "@/components/layout/login-link-forwarder";
import { Toaster } from "@/components/ui/sonner";
import { pricing } from "@/config/pricing";
import { colors, themeCss } from "@/config/theme";
import { routing, textDirection } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/env";

import "../globals.css";

/** Both languages are built ahead of time. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** The site address for share previews; none yet (e.g. a local build without it) is fine. */
function siteUrlOrUndefined(): URL | undefined {
  try {
    return new URL(getSiteUrl());
  } catch {
    return undefined;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  const t = await getTranslations("Metadata");
  const ogLocale = locale === "fr-MA" ? "fr_MA" : "ar_MA";
  const description = t("description", { days: pricing.trialDays });
  return {
    metadataBase: siteUrlOrUndefined(),
    title: { default: t("title"), template: `%s · ${t("siteName")}` },
    description,
    applicationName: t("siteName"),
    openGraph: {
      type: "website",
      siteName: t("siteName"),
      title: t("title"),
      description,
      locale: ogLocale,
      images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: t("siteName") }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description,
      images: ["/brand/og-image.png"],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: colors.background,
  colorScheme: "dark",
};

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const dir = textDirection(locale);

  return (
    <html lang={locale} dir={dir}>
      <head>
        {/* All colors and fonts, from src/config/theme.ts. */}
        <style id="yamouri-theme" dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-dvh">
        <NextIntlClientProvider>
          {children}
          <Toaster dir={dir} />
          <LoginLinkForwarder />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
