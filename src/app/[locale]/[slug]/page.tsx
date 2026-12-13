import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense, type CSSProperties } from "react";

import { BrandMark } from "@/components/brand/app-logo";
import { BackgroundShapes } from "@/components/brand/background-shapes";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Link } from "@/i18n/navigation";
import { cardColors } from "@/lib/colors";
import { getMyCardForSlug, getPublicCard, type PublicCard } from "@/lib/data/public-card";
import { BusinessHero, BusinessLine } from "./business-hero";
import { JoinForm } from "./join-form";
import { MyCardSection } from "./my-card";

/**
 * A business's public page: yoursite.ma/{slug} (the QR code on the counter
 * opens it). New customers sign up here; returning customers see their card.
 */

export async function generateMetadata({ params }: PageProps<"/[locale]/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const card = await getPublicCard(slug);
  if (!card) return {};
  const t = await getTranslations("PublicCard");
  return {
    title: t("metaTitle", { business: card.name, card: card.card_title ?? "" }),
    description: t("metaDescription", { business: card.name }),
  };
}

export default function PublicCardPage({ params }: PageProps<"/[locale]/[slug]">) {
  return (
    <Suspense fallback={<PublicCardSkeleton />}>
      {params.then(({ slug }) => (
        <PublicCardContent slug={slug} />
      ))}
    </Suspense>
  );
}

async function PublicCardContent({ slug }: { slug: string }) {
  const card = await getPublicCard(slug);
  if (!card) notFound();
  const myCard = await getMyCardForSlug(slug);
  const t = await getTranslations("PublicCard");

  // The business's color tints the background glow; buttons stay in the app's gold.
  const { background, foreground } = cardColors(card.brand_color);
  const theme = { "--brand": background, "--brand-foreground": foreground } as CSSProperties;

  return (
    <div className="relative min-h-dvh" style={theme}>
      <BackgroundShapes />
      <header className="mx-auto flex max-w-md justify-end px-4 py-4">
        <LanguageSwitcher />
      </header>

      <main className="mx-auto max-w-md space-y-8 px-4 pb-12">
        {myCard ? (
          <>
            <BusinessLine card={card} />
            <MyCardSection card={myCard} />
          </>
        ) : (
          <>
            <BusinessHero card={card} />
            {card.accepting ? <JoinSection card={card} /> : <Unavailable />}
          </>
        )}

        <footer className="pt-4 text-center text-xs text-muted-foreground">
          <Link href="/" className="inline-flex items-center gap-2 transition-colors hover:text-gold-light">
            <BrandMark className="size-5 rounded-md" />
            {t("poweredBy")}
          </Link>
        </footer>
      </main>
    </div>
  );
}

async function JoinSection({ card }: { card: PublicCard }) {
  const t = await getTranslations("PublicCard");
  return (
    <section className="space-y-5 rounded-3xl border bg-card/80 p-5 shadow-soft backdrop-blur sm:p-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold">{t("join")}</h2>
        <p className="text-sm text-muted-foreground">{t("joinSubtitle")}</p>
      </div>
      <JoinForm slug={card.slug} businessName={card.name} />
    </section>
  );
}

async function Unavailable() {
  const t = await getTranslations("PublicCard");
  return (
    <section className="rounded-3xl border bg-card/90 p-6 text-center shadow-soft" data-testid="join-unavailable">
      <h2 className="mb-1 text-xl font-bold">{t("unavailableTitle")}</h2>
      <p className="text-muted-foreground">{t("unavailableText")}</p>
    </section>
  );
}

function PublicCardSkeleton() {
  return (
    <div className="mx-auto max-w-md space-y-6 px-4 pt-20" aria-busy>
      <div className="h-64 animate-pulse rounded-[28px] bg-muted" />
      <div className="h-96 animate-pulse rounded-3xl bg-card/80" />
    </div>
  );
}
