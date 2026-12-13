import {
  CalendarCheck,
  ExternalLink,
  FlaskConical,
  Megaphone,
  Pencil,
  QrCode,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Users,
  UsersRound,
} from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { WalletCardPreview } from "@/components/card-preview/wallet-card-preview";
import { CopyButton } from "@/components/layout/copy-button";
import { Button } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { getCustomerCount, getSessionUser, hasPaid, isPlatformAdmin } from "@/lib/data/merchant";
import { getSiteUrl, publicPageUrl } from "@/lib/env";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import { getWalletSettings } from "@/lib/wallet/settings";
import { requireMerchant } from "./merchant-gate";
import { StatsSection } from "./stats/stats-section";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { role, merchant, program, access } = await requireMerchant();
  const t = await getTranslations("Dashboard");
  const tPlans = await getTranslations("Plans");
  const format = await getFormatter();

  // Staff only scan cards: their home is the scan screen.
  if (role === "staff") redirect({ href: "/dashboard/scan", locale: await getLocale() });

  const until = format.dateTime(new Date(`${merchant.paid_until}T12:00:00`), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const publicUrl = publicPageUrl(getSiteUrl(), merchant.slug, merchant.default_locale);
  const [customers, admin, paid, user] = await Promise.all([
    getCustomerCount(merchant.id),
    isPlatformAdmin(),
    hasPaid(merchant.id),
    getSessionUser(),
  ]);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground" data-testid="dashboard-hello">
            {user?.name ? t.rich("helloName", { name: user.name, bdi: (chunks) => <bdi>{chunks}</bdi> }) : t("hello")} 👋
          </p>
          <h1 className="text-3xl font-bold sm:text-4xl" data-testid="dashboard-business-name">
            {merchant.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin && (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin" data-testid="admin-link">
                <ShieldCheck aria-hidden />
                {t("adminPanel")}
              </Link>
            </Button>
          )}
          {/* The trial / subscription badge opens the "pay my subscription" page. */}
          <Link
            href="/dashboard/pay"
            className="group inline-flex items-center gap-2 rounded-full border border-gold/25 bg-secondary py-1.5 ps-3 pe-1.5 text-sm font-medium text-secondary-foreground transition hover:border-gold/60"
            data-testid="plan-badge"
          >
            <CalendarCheck className="size-4" aria-hidden />
            {paid ? t("paidUntil", { date: until }) : t("trialUntil", { date: until })}
            <span className="text-secondary-foreground/60" aria-hidden>
              ·
            </span>
            {tPlans(`${merchant.plan}.name`)}
            <span className="rounded-full bg-gold-gradient px-2.5 py-0.5 text-xs font-bold text-primary-foreground transition group-hover:brightness-110">
              {t("payNow")}
            </span>
          </Link>
        </div>
      </section>

      {access.endingSoon && (
        <p
          className="flex items-start gap-3 rounded-3xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
          role="status"
          data-testid="ending-soon"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span className="flex-1">
            {t("endingSoon", { days: access.daysLeft, date: until })}{" "}
            <Link href="/dashboard/pay" className="font-semibold underline underline-offset-4">
              {t("payNow")}
            </Link>
          </span>
        </p>
      )}

      <section>
        <h2 className="mb-3 font-bold">{t("atCounter")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/scan"
            className="flex flex-col gap-2 rounded-3xl bg-gold-gradient p-5 text-primary-foreground shadow-gold transition duration-300 hover:-translate-y-0.5 hover:brightness-105"
            data-testid="scan-link"
          >
            <ScanLine className="size-7" aria-hidden />
            <span className="text-lg font-bold">{t("tiles.scan")}</span>
            <span className="text-sm opacity-90">{t("tiles.scanHint")}</span>
          </Link>
          <Link
            href="/dashboard/team"
            className="flex flex-col gap-2 rounded-3xl border bg-card p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:bg-accent"
            data-testid="team-link"
          >
            <UsersRound className="size-7 text-brand" aria-hidden />
            <span className="text-lg font-bold">{t("tiles.team")}</span>
            <span className="text-sm text-muted-foreground">{t("tiles.teamHint")}</span>
          </Link>
        </div>
      </section>

      <Suspense fallback={<StatsSkeleton />}>
        <StatsSection />
      </Suspense>

      <section>
        <h2 className="mb-3 font-bold">{t("talkToCustomers")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/dashboard/customers"
            className="flex items-center gap-4 rounded-3xl border bg-card p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:bg-accent"
            data-testid="customers-link"
          >
            <Users className="size-8 shrink-0 text-brand" aria-hidden />
            <span className="flex flex-col gap-1">
              <span className="text-lg font-bold">{t("tiles.customers")}</span>
              <span className="text-sm text-muted-foreground">{t("tiles.customersHint")}</span>
            </span>
          </Link>
          <Link
            href="/dashboard/campaigns"
            className="flex items-center gap-4 rounded-3xl border bg-card p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:bg-accent"
            data-testid="campaigns-link"
          >
            <Megaphone className="size-8 shrink-0 text-brand" aria-hidden />
            <span className="flex flex-col gap-1">
              <span className="text-lg font-bold">{t("tiles.campaigns")}</span>
              <span className="text-sm text-muted-foreground">{t("tiles.campaignsHint")}</span>
            </span>
          </Link>
        </div>
      </section>

      <div className="grid gap-8 md:grid-cols-[360px_minmax(0,1fr)]">
        <section className="space-y-4">
          <h2 className="font-bold">{t("yourCard")}</h2>
          <WalletCardPreview
            businessName={merchant.name}
            logoUrl={trustedLogoUrl(merchant.logo_url)}
            brandColor={merchant.brand_color}
            cardTitle={program?.card_title ?? ""}
            stampsRequired={program?.stamps_required ?? 10}
            rewardText={program?.reward_text ?? ""}
          />
          <Button asChild size="lg" className="w-full">
            <Link href="/dashboard/card">
              <Pencil aria-hidden />
              {t("editCard")}
            </Link>
          </Button>
        </section>

        <section className="space-y-6">
          <div className="space-y-3 rounded-3xl border bg-card p-5 shadow-soft">
            <h2 className="font-bold">{t("publicLink")}</h2>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 font-mono text-lg break-all text-brand hover:underline ltr-text"
              data-testid="public-link"
            >
              {publicUrl.replace(/^https?:\/\//, "")}
              <ExternalLink className="size-4 shrink-0" aria-hidden />
            </a>
            <p className="text-sm text-muted-foreground">{t("publicLinkHint")}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={publicUrl} label={t("copyLink")} copiedLabel={t("copied")} />
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/qr" data-testid="qr-poster-link">
                  <QrCode aria-hidden />
                  {t("printQr")}
                </Link>
              </Button>
            </div>
            <p className="flex items-center gap-2 border-t pt-3 text-sm font-medium" data-testid="customers-count">
              <Users className="size-4 text-muted-foreground" aria-hidden />
              {t("customersCount", { count: customers })}
            </p>
          </div>

          <WalletStatus />
        </section>
      </div>
    </div>
  );
}

/** Tells the owner when wallet cards are still in test mode (keys not added yet). */
async function WalletStatus() {
  const t = await getTranslations("Dashboard");
  const { apple, google } = getWalletSettings();
  if (apple.mode === "live" && google.mode === "live") return null;
  const problems = [
    ...(apple.mode === "test" ? apple.problems : []),
    ...(google.mode === "test" ? google.problems : []),
  ];

  return (
    <div
      className="flex gap-3 rounded-3xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
      data-testid="wallet-status"
    >
      <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="space-y-2">
        <p>{t("walletTestMode")}</p>
        {problems.length > 0 && (
          <>
            <p className="font-semibold">{t("walletProblems")}</p>
            <ul className="list-disc ps-5 font-mono text-xs ltr-text" dir="ltr">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-28 animate-pulse rounded-3xl bg-muted" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-card/80" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy>
      <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-8 md:grid-cols-[360px_minmax(0,1fr)]">
        <div className="h-[30rem] animate-pulse rounded-[28px] bg-muted" />
        <div className="h-40 animate-pulse rounded-3xl bg-card/80" />
      </div>
    </div>
  );
}
