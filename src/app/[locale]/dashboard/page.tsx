import { CalendarCheck, Megaphone, Pencil, QrCode, ScanLine, Users, type LucideIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { WalletCardPreview } from "@/components/card-preview/wallet-card-preview";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSiteHost } from "@/lib/env";
import { requireMerchant } from "./merchant-gate";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { role, merchant, program } = await requireMerchant();
  const t = await getTranslations("Dashboard");
  const format = await getFormatter();

  if (role === "staff") {
    return (
      <div className="rounded-3xl border bg-card p-6 text-center shadow-sm">
        <h1 className="mb-2 text-2xl font-bold">{merchant.name}</h1>
        <p className="text-muted-foreground">{t("staffNotice")}</p>
      </div>
    );
  }

  const until = format.dateTime(new Date(`${merchant.paid_until}T12:00:00`), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const comingNext: { key: "qr" | "scan" | "campaigns" | "customers"; icon: LucideIcon }[] = [
    { key: "qr", icon: QrCode },
    { key: "scan", icon: ScanLine },
    { key: "campaigns", icon: Megaphone },
    { key: "customers", icon: Users },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground">{t("hello")} 👋</p>
          <h1 className="text-3xl font-bold" data-testid="dashboard-business-name">
            {merchant.name}
          </h1>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground">
          <CalendarCheck className="size-4" aria-hidden />
          {merchant.plan === "trial" ? t("trialUntil", { date: until }) : t("paidUntil", { date: until })}
        </span>
      </section>

      <div className="grid gap-8 md:grid-cols-[360px_minmax(0,1fr)]">
        <section className="space-y-4">
          <h2 className="font-bold">{t("yourCard")}</h2>
          <WalletCardPreview
            businessName={merchant.name}
            logoUrl={merchant.logo_url}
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
          <div className="rounded-3xl border bg-card p-5 shadow-sm">
            <h2 className="mb-1 font-bold">{t("publicLink")}</h2>
            <p className="font-mono text-lg ltr-text" data-testid="public-link">
              {getSiteHost()}/{merchant.slug}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{t("publicLinkSoon")}</p>
          </div>

          <div>
            <h2 className="mb-3 font-bold">{t("comingNext")}</h2>
            <ul className="grid grid-cols-2 gap-3">
              {comingNext.map(({ key, icon: Icon }) => (
                <li
                  key={key}
                  className="flex flex-col gap-3 rounded-3xl border border-dashed bg-card/60 p-4 text-muted-foreground"
                >
                  <Icon className="size-6" aria-hidden />
                  <span className="text-sm font-medium">{t(`tiles.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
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
