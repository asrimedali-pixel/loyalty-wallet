import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Cake,
  CalendarClock,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Coffee,
  Coins,
  CreditCard,
  Gift,
  MessageCircle,
  QrCode,
  Repeat,
  Scissors,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Timer,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { pricing } from "@/config/pricing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { PhoneMockup } from "./phone-mockup";

const days = pricing.trialDays;

/** "→" that points forward in both reading directions. */
function ForwardArrow() {
  return (
    <>
      <ArrowLeft className="ltr:hidden" aria-hidden />
      <ArrowRight className="rtl:hidden" aria-hidden />
    </>
  );
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="reveal mx-auto mb-12 max-w-2xl text-center">
      <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-gold uppercase">
        <span className="h-px w-6 bg-gold/60" aria-hidden />
        {eyebrow}
        <span className="h-px w-6 bg-gold/60" aria-hidden />
      </p>
      <h2 className="text-3xl leading-tight font-bold text-balance sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-lg text-pretty text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function Section({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24", className)}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

function IconBadge({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-12 shrink-0 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

// ── Hero ─────────────────────────────────────────────────────────────────────

export async function Hero() {
  const t = await getTranslations("Landing.hero");
  const tAuth = await getTranslations("Auth");
  const trust = [
    { key: "card", icon: CreditCard },
    { key: "fast", icon: Timer },
    { key: "noApp", icon: Smartphone },
  ] as const;

  return (
    <section className="relative overflow-hidden px-4 pt-10 pb-20 sm:px-6 sm:pt-16 lg:pt-24 lg:pb-28">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-7 text-center lg:text-start">
          <p
            className="rise-in inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold-light"
            data-testid="hero-badge"
          >
            <Sparkles className="size-4" aria-hidden />
            {t("badge")}
          </p>
          <h1
            className="rise-in text-4xl leading-[1.15] font-bold text-balance sm:text-5xl lg:text-6xl"
            style={{ animationDelay: "80ms" }}
          >
            {t.rich("title", { gold: (chunks) => <span className="text-gold-gradient">{chunks}</span> })}
          </h1>
          <p
            className="rise-in mx-auto max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground lg:mx-0"
            style={{ animationDelay: "160ms" }}
          >
            {t("subtitle")}
          </p>
          <div
            className="rise-in flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
            style={{ animationDelay: "240ms" }}
          >
            <Button asChild size="xl" className="w-full sm:w-auto">
              <Link href="/signup" data-testid="hero-cta">
                {t("cta", { days })}
                <ForwardArrow />
              </Link>
            </Button>
            <Button asChild size="xl" variant="outline" className="w-full sm:w-auto">
              <a href="#how">{t("secondary")}</a>
            </Button>
          </div>
          <ul
            className="rise-in flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start"
            style={{ animationDelay: "320ms" }}
          >
            {trust.map(({ key, icon: Icon }) => (
              <li key={key} className="flex items-center gap-2">
                <Icon className="size-4 text-gold" aria-hidden />
                {t(`trust.${key}`)}
              </li>
            ))}
          </ul>
          <p className="rise-in text-sm text-muted-foreground" style={{ animationDelay: "400ms" }}>
            {tAuth("haveAccount")}{" "}
            <Link href="/login" className="font-semibold text-gold-light underline-offset-4 hover:underline">
              {tAuth("loginLink")}
            </Link>
          </p>
        </div>

        <div className="rise-in pt-16 pb-4 sm:pt-6" style={{ animationDelay: "200ms" }}>
          <PhoneMockup />
          <p className="mt-10 flex items-center justify-center gap-3 text-xs font-medium tracking-wide text-silver/80" dir="ltr">
            <span className="rounded-full border border-white/10 px-3 py-1">Apple Wallet</span>
            <span className="rounded-full border border-white/10 px-3 py-1">Google Wallet</span>
          </p>
        </div>
      </div>
    </section>
  );
}

// ── How it works ─────────────────────────────────────────────────────────────

export async function HowItWorks() {
  const t = await getTranslations("Landing.steps");
  const steps = [
    { key: "scan", icon: QrCode },
    { key: "wallet", icon: Smartphone },
    { key: "rewards", icon: Gift },
  ] as const;

  return (
    <Section id="how">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      <ol className="relative grid gap-6 md:grid-cols-3">
        <div
          aria-hidden
          className="absolute inset-x-[16%] top-12 hidden h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent md:block"
        />
        {steps.map(({ key, icon }, index) => (
          <li
            key={key}
            className="reveal relative rounded-3xl border bg-card/70 p-7 text-center shadow-soft backdrop-blur"
          >
            <div className="relative mx-auto mb-6 grid size-24 place-items-center rounded-full border border-gold/30 bg-background">
              <IconBadge icon={icon} className="size-14 rounded-full" />
              <span className="absolute -top-1 -end-1 grid size-8 place-items-center rounded-full bg-gold-gradient font-heading text-sm font-bold text-primary-foreground ltr-text">
                {index + 1}
              </span>
            </div>
            <h3 className="mb-2 text-lg font-bold">{t(`${key}.title`)}</h3>
            <p className="text-muted-foreground">{t(`${key}.text`)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

// ── Benefits ─────────────────────────────────────────────────────────────────

export async function Benefits() {
  const t = await getTranslations("Landing.benefits");
  const items = [
    { key: "returning", icon: Repeat },
    { key: "lockscreen", icon: BellRing },
    { key: "birthday", icon: Cake },
    { key: "slowDays", icon: CalendarClock },
    { key: "stats", icon: ChartNoAxesColumn },
    { key: "revenue", icon: Coins },
  ] as const;

  return (
    <Section id="benefits" className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/3 -z-10 mx-auto h-72 max-w-3xl rounded-full bg-gold/[0.06] blur-3xl"
      />
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ key, icon }) => (
          <li
            key={key}
            className={cn(
              "reveal group rounded-3xl border bg-card/70 p-7 shadow-soft backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-gold/35",
              key === "revenue" && "border-gold/30 bg-gradient-to-br from-gold/[0.12] to-card/70",
            )}
          >
            <IconBadge icon={icon} className="mb-5 transition-transform duration-300 group-hover:scale-110" />
            <h3 className="mb-2 text-lg font-bold">{t(`${key}.title`)}</h3>
            <p className="leading-relaxed text-muted-foreground">{t(`${key}.text`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ── Who it's for ─────────────────────────────────────────────────────────────

export async function WhoItsFor() {
  const t = await getTranslations("Landing.who");
  const items = [
    { key: "cafes", icon: Coffee },
    { key: "restaurants", icon: UtensilsCrossed },
    { key: "salons", icon: Sparkles },
    { key: "barbers", icon: Scissors },
    { key: "shops", icon: ShoppingBag },
  ] as const;

  return (
    <Section id="who">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {items.map(({ key, icon }) => (
          <li
            key={key}
            className="reveal flex flex-col items-center gap-3 rounded-3xl border bg-card/60 p-6 text-center shadow-soft transition duration-300 last:col-span-2 hover:border-gold/35 md:last:col-span-1"
          >
            <IconBadge icon={icon} className="size-14 rounded-full" />
            <h3 className="font-bold">{t(`${key}.title`)}</h3>
            <p className="text-sm text-gold-light/90">{t(`${key}.example`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ── Pricing ──────────────────────────────────────────────────────────────────

export async function Pricing() {
  const t = await getTranslations("Landing.pricing");
  const format = await getFormatter();
  const features = ["f1", "f2", "f3", "f4", "f5"] as const;

  return (
    <Section id="pricing">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle", { days })} />
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2 md:items-center">
        {pricing.plans.map((plan) => (
          <div
            key={plan.id}
            className={cn(
              "reveal rounded-[2rem]",
              plan.highlighted ? "bg-gold-gradient p-px shadow-gold md:scale-[1.03]" : "border",
            )}
            data-testid={`plan-${plan.id}`}
          >
            <div className="relative flex h-full flex-col rounded-[calc(2rem-1px)] bg-card p-8">
              {plan.highlighted && (
                <span className="absolute -top-3.5 start-1/2 -translate-x-1/2 rounded-full bg-gold-gradient px-4 py-1 text-xs font-bold text-primary-foreground shadow-gold rtl:translate-x-1/2">
                  {t("popular")}
                </span>
              )}
              <h3 className="font-heading text-2xl font-bold">
                <bdi>{t(`plans.${plan.id}.name`)}</bdi>
              </h3>
              <p className="mt-1 text-muted-foreground">{t(`plans.${plan.id}.tagline`)}</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span
                  className={cn("font-heading text-5xl font-bold", plan.highlighted && "text-gold-gradient")}
                  data-testid={`price-${plan.id}`}
                >
                  {t("price", { amount: format.number(plan.monthlyPrice) })}
                </span>
                <span className="text-muted-foreground">{t("perMonth")}</span>
              </p>
              <ul className="my-8 space-y-3">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold/15 text-gold">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                    <span>{t(`plans.${plan.id}.features.${feature}`)}</span>
                  </li>
                ))}
              </ul>
              <Button asChild size="lg" variant={plan.highlighted ? "default" : "outline"} className="mt-auto w-full">
                <Link href="/signup">{t("cta", { days })}</Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">{t("trialNote")}</p>
    </Section>
  );
}

// ── FAQ ──────────────────────────────────────────────────────────────────────

export const FAQ_KEYS = ["q1", "q2", "q3", "q4", "q5", "q6"] as const;

export async function Faq() {
  const t = await getTranslations("Landing.faq");

  return (
    <Section id="faq">
      <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />
      <div className="mx-auto max-w-3xl space-y-3">
        {FAQ_KEYS.map((key) => (
          <details
            key={key}
            className="reveal group rounded-2xl border bg-card/70 shadow-soft transition-colors open:border-gold/35"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold [&::-webkit-details-marker]:hidden">
              {t(`${key}.q`, { days })}
              <ChevronDown
                className="size-5 shrink-0 text-gold transition-transform duration-300 group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <p className="px-5 pb-5 leading-relaxed text-muted-foreground">{t(`${key}.a`)}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

// ── Final call to action ─────────────────────────────────────────────────────

export async function FinalCta({ whatsappUrl }: { whatsappUrl: string | null }) {
  const t = await getTranslations("Landing.finalCta");

  return (
    <Section className="pt-0 sm:pt-0">
      <div className="reveal relative overflow-hidden rounded-[2.5rem] border border-gold/30 bg-gradient-to-br from-surface-raised via-card to-background p-10 text-center shadow-soft sm:p-16">
        <div aria-hidden className="absolute -top-24 start-1/2 h-48 w-[36rem] -translate-x-1/2 rounded-full bg-gold/20 blur-3xl rtl:translate-x-1/2" />
        <h2 className="relative text-3xl font-bold text-balance sm:text-4xl">{t("title")}</h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-muted-foreground">{t("text", { days })}</p>
        <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="xl" className="w-full sm:w-auto">
            <Link href="/signup" data-testid="final-cta">
              {t("cta", { days })}
              <ForwardArrow />
            </Link>
          </Button>
          {whatsappUrl && (
            <Button asChild size="xl" variant="outline" className="w-full sm:w-auto">
              <a href={whatsappUrl} target="_blank" rel="noreferrer">
                <MessageCircle className="text-whatsapp" aria-hidden />
                {t("whatsapp")}
              </a>
            </Button>
          )}
        </div>
      </div>
    </Section>
  );
}
