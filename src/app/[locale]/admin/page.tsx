import { ExternalLink, Search, Store, UserRound } from "lucide-react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pricing } from "@/config/pricing";
import { Link, redirect } from "@/i18n/navigation";
import { daysBetween } from "@/lib/billing/access";
import { getAdminMerchants, type AdminMerchant } from "@/lib/data/admin";
import { getMyMerchantContext, getSessionUser, isPlatformAdmin } from "@/lib/data/merchant";
import { getSiteUrl, publicPageUrl } from "@/lib/env";
import { searchText } from "@/lib/stats/dashboard";
import { cn } from "@/lib/utils";
import { MerchantActions } from "./merchant-actions";

/**
 * Phase 6: the super admin panel. Only accounts in platform_admins see it
 * (everyone else gets "page not found"; the database refuses them too).
 */
export default function AdminPage(props: PageProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <AdminContent searchParams={props.searchParams} />
    </Suspense>
  );
}

type State = "trial" | "active" | "expired" | "suspended";

const STATE_STYLES: Record<State, string> = {
  trial: "bg-gold/15 text-gold-light",
  active: "bg-success-soft text-success",
  expired: "bg-warning-soft text-warning",
  suspended: "bg-danger-soft text-danger",
};

/** "trial" = can use the app and has not paid yet. An ended trial is "expired". */
function state(merchant: AdminMerchant): State {
  if (merchant.status === "suspended") return "suspended";
  if (!merchant.is_active) return "expired";
  return merchant.in_trial ? "trial" : "active";
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/[locale]/admin">["searchParams"] }) {
  const locale = await getLocale();
  if (!(await getSessionUser())) redirect({ href: "/login", locale });
  if (!(await isPlatformAdmin())) notFound();

  const t = await getTranslations("Admin");
  const query = searchText((await searchParams).q);
  const [merchants, own] = await Promise.all([getAdminMerchants(query), getMyMerchantContext()]);
  const counts = {
    total: merchants.length,
    active: merchants.filter((merchant) => ["active", "trial"].includes(state(merchant))).length,
    trial: merchants.filter((merchant) => state(merchant) === "trial").length,
    expired: merchants.filter((merchant) => state(merchant) === "expired").length,
    suspended: merchants.filter((merchant) => state(merchant) === "suspended").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
          <p className="text-muted-foreground">{t("subtitle")}</p>
        </div>
        {own && (
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">
              <Store aria-hidden />
              {t("myBusiness")}
            </Link>
          </Button>
        )}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="admin-counts">
        {(Object.keys(counts) as (keyof typeof counts)[]).map((key) => (
          <li key={key} className="rounded-3xl border bg-card p-4 shadow-soft">
            <span className="block text-sm text-muted-foreground">{t(`counts.${key}`)}</span>
            <span className="text-2xl font-bold tabular-nums">{counts[key]}</span>
          </li>
        ))}
      </ul>

      <form role="search" className="flex gap-2" method="get">
        <label htmlFor="merchant-search" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="merchant-search"
          name="q"
          type="search"
          defaultValue={query}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          maxLength={80}
        />
        <Button type="submit" size="lg">
          <Search aria-hidden />
          <span className="max-sm:sr-only">{t("search")}</span>
        </Button>
      </form>

      {merchants.length === 0 ? (
        <p className="rounded-3xl border border-dashed bg-card/60 p-8 text-center text-muted-foreground">
          {query ? t("noMatch") : t("empty")}
        </p>
      ) : (
        <ul className="space-y-3" data-testid="admin-merchants">
          {merchants.map((merchant) => (
            <MerchantCard key={merchant.id} merchant={merchant} />
          ))}
        </ul>
      )}
    </div>
  );
}

async function MerchantCard({ merchant }: { merchant: AdminMerchant }) {
  const t = await getTranslations("Admin");
  const format = await getFormatter();
  const date = (value: string) =>
    format.dateTime(new Date(`${value}T12:00:00Z`), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const current = state(merchant);
  const daysLeft = daysBetween(merchant.today, merchant.paid_until);
  const publicUrl = publicPageUrl(getSiteUrl(), merchant.slug, "ar");

  return (
    <li className="space-y-3 rounded-3xl border bg-card p-5 shadow-soft" data-testid={`merchant-${merchant.slug}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-lg font-bold">{merchant.name}</p>
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-sm text-brand hover:underline ltr-text"
            dir="ltr"
          >
            /{merchant.slug}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
          {merchant.owner_email && (
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <UserRound className="size-4" aria-hidden />
              <span className="truncate ltr-text" dir="ltr">
                {merchant.owner_email}
              </span>
              {merchant.city && <span>· {merchant.city}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <span
            className="rounded-full border border-gold/30 bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
            data-testid={`badge-${merchant.plan}`}
          >
            {t("planBadge", {
              plan: t(`plans.${merchant.plan}`),
              price: format.number(pricing.plans[merchant.plan].price),
            })}
          </span>
          <span
            className={cn("rounded-full px-3 py-1 text-xs font-semibold", STATE_STYLES[current])}
            data-testid={`badge-${current}`}
          >
            {t(`badges.${current}`)}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">{t("paidUntil")}</dt>
          <dd
            className={cn("font-semibold", (current === "expired" || current === "suspended") && "text-destructive")}
            data-testid="paid-until"
          >
            {date(merchant.paid_until)}
          </dd>
          <dd className="text-xs text-muted-foreground">
            {daysLeft >= 0 ? t("daysLeft", { count: daysLeft }) : t("daysAgo", { count: -daysLeft })}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("customers")}</dt>
          <dd className="font-semibold tabular-nums" data-testid="merchant-customers">
            {format.number(merchant.customers)}
          </dd>
          <dd className="text-xs text-muted-foreground">{t("visits30d", { count: merchant.visits_30d })}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("lastPayment")}</dt>
          <dd className="font-semibold">
            {merchant.last_payment_on && merchant.last_payment_amount !== null
              ? t("paymentLine", {
                  amount: format.number(merchant.last_payment_amount, { maximumFractionDigits: 2 }),
                  date: date(merchant.last_payment_on),
                })
              : t("noPayment")}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("since")}</dt>
          <dd className="font-semibold">{date(merchant.created_at.slice(0, 10))}</dd>
        </div>
      </dl>

      <MerchantActions
        merchantId={merchant.id}
        name={merchant.name}
        status={merchant.status}
        plan={merchant.plan}
        paidUntil={merchant.paid_until}
        today={merchant.today}
      />
    </li>
  );
}
