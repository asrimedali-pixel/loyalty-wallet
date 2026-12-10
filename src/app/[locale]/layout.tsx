import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { LoginLinkForwarder } from "@/components/layout/login-link-forwarder";
import { Toaster } from "@/components/ui/sonner";
import { routing, textDirection } from "@/i18n/routing";

import "../globals.css";

/** Both languages are built ahead of time. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return { title: t("title"), description: t("description") };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f7fb",
};

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const dir = textDirection(locale);

  return (
    <html lang={locale} dir={dir}>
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
