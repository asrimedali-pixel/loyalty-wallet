import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHeader } from "@/components/landing/landing-header";
import {
  Benefits,
  Faq,
  FAQ_KEYS,
  FinalCta,
  Hero,
  HowItWorks,
  Pricing,
  WhoItsFor,
} from "@/components/landing/sections";
import { WhatsAppButton } from "@/components/landing/whatsapp-button";
import { pricing } from "@/config/pricing";
import { getPathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { getSupportContact } from "@/lib/billing/support";

/** Search engines: the Darija and French versions of this page are the same page. */
export async function generateMetadata(): Promise<Metadata> {
  const locale = (await rootLocale()) as AppLocale;
  return {
    alternates: {
      canonical: getPathname({ href: "/", locale }),
      languages: Object.fromEntries(
        routing.locales.map((language) => [language, getPathname({ href: "/", locale: language })]),
      ),
    },
  };
}

/**
 * Public home page (marketing): turns visitors into sign-ups.
 * Fully static: built once, served instantly. Prices: src/config/pricing.ts.
 */
export default async function LandingPage() {
  const t = await getTranslations("Landing");
  const support = getSupportContact();
  const whatsappUrl = support.whatsappUrl
    ? `${support.whatsappUrl}?text=${encodeURIComponent(t("whatsapp.message"))}`
    : null;

  return (
    <div className="relative">
      <BackgroundShapes />
      <LandingHeader />
      <main>
        <Hero />
        <HowItWorks />
        <Benefits />
        <WhoItsFor />
        <Pricing />
        <Faq />
        <FinalCta whatsappUrl={whatsappUrl} />
      </main>
      <LandingFooter />
      {whatsappUrl && <WhatsAppButton href={whatsappUrl} label={t("whatsapp.label")} />}
      <StructuredData />
    </div>
  );
}

/** Tells search engines what Yamouri is, its prices and the FAQ (can show as rich results). */
async function StructuredData() {
  const t = await getTranslations("Landing");
  const tMeta = await getTranslations("Metadata");
  const tPlans = await getTranslations("Plans");
  const days = pricing.trialDays;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: tMeta("siteName"),
      description: tMeta("description", { days }),
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      offers: pricing.order.map((id) => ({
        "@type": "Offer",
        name: tPlans(`${id}.name`),
        price: pricing.plans[id].price,
        priceCurrency: "MAD",
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_KEYS.map((key) => ({
        "@type": "Question",
        name: t(`faq.${key}.q`, { days }),
        acceptedAnswer: { "@type": "Answer", text: t(`faq.${key}.a`) },
      })),
    },
  ];

  return (
    <script
      type="application/ld+json"
      // "<" is escaped so the text can never close the <script> tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
