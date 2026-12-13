import {
  AlertTriangle,
  ArrowLeft,
  Cake,
  CalendarClock,
  CalendarDays,
  FlaskConical,
  History,
  Megaphone,
  Smartphone,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import type { CampaignsOverview, HistoryEntry, ScheduledOffer } from "@/lib/data/campaigns";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import type { Database } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { MAX_SLOW_DAY_MESSAGES } from "@/lib/validation/campaign";
import { BirthdayForm, NewSlowDay, SlowDayItem } from "./automatic-forms";
import { CancelOfferButton } from "./cancel-offer-button";
import { OfferForm } from "./offer-form";

type MerchantRow = Database["public"]["Tables"]["merchants"]["Row"];

/** Planned offers can be set at most this many days ahead (the database allows 60). */
const LAST_PLANNING_DAY = 59;

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type CampaignsViewProps = {
  merchant: Pick<MerchantRow, "name" | "logo_url" | "brand_color" | "timezone">;
  overview: CampaignsOverview;
  /** Today in the business's time ("2026-12-24"). */
  today: string;
  /** Subscription paid and business not suspended (otherwise nothing is sent). */
  active: boolean;
  /** "live": Apple and Google keys added; "partly": one of them; "test": none. */
  wallets: "live" | "partly" | "test";
};

/** The campaigns page itself, given its data (see page.tsx). */
export async function CampaignsView({ merchant, overview, today, active, wallets }: CampaignsViewProps) {
  const t = await getTranslations("Campaigns");
  const tCommon = await getTranslations("Common");
  const { audience } = overview;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tCommon("back")}
      </Link>
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      <ul className="grid grid-cols-3 gap-3" data-testid="campaign-audience">
        <Stat icon={Users} value={audience.customers} label={t("audience.customers", { count: audience.customers })} />
        <Stat
          icon={Smartphone}
          value={audience.walletCards}
          label={t("audience.walletCards", { count: audience.walletCards })}
        />
        <Stat icon={Cake} value={audience.withBirthday} label={t("audience.birthdays", { count: audience.withBirthday })} />
      </ul>

      {!active && (
        <Notice tone="danger" icon={AlertTriangle} testId="campaigns-inactive">
          {t("inactive")}
        </Notice>
      )}
      {wallets !== "live" && (
        <Notice tone="warning" icon={FlaskConical} testId="campaigns-test-mode">
          {wallets === "partly" ? t("walletPartlyLive") : t("walletTestMode")}
        </Notice>
      )}

      <Section icon={Megaphone} title={t("offer.title")} hint={t("offer.hint")}>
        <OfferForm
          businessName={merchant.name}
          logoUrl={trustedLogoUrl(merchant.logo_url)}
          brandColor={merchant.brand_color}
          customers={audience.customers}
          offersLeftToday={Math.max(0, audience.offersPerDay - audience.offersToday)}
          offersPerDay={audience.offersPerDay}
          today={today}
          lastDay={addDays(today, LAST_PLANNING_DAY)}
        />
        {overview.scheduled.length > 0 && <PlannedOffers offers={overview.scheduled} timeZone={merchant.timezone} />}
      </Section>

      <Section icon={Cake} title={t("birthday.title")} hint={t("birthday.hint")}>
        <BirthdayForm initial={overview.birthday} />
        {audience.withBirthday === 0 && <p className="text-sm text-muted-foreground">{t("birthday.noBirthdays")}</p>}
      </Section>

      <Section icon={CalendarDays} title={t("slowDay.title")} hint={t("slowDay.hint")}>
        <SlowDays overview={overview} />
      </Section>

      <CampaignHistory entries={overview.history} timeZone={merchant.timezone} />
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: LucideIcon; value: number; label: string }) {
  return (
    <li className="flex flex-col gap-1 rounded-3xl border bg-card p-4 shadow-soft">
      <Icon className="size-5 text-brand" aria-hidden />
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </li>
  );
}

function Notice({
  tone,
  icon: Icon,
  testId,
  children,
}: {
  tone: "warning" | "danger";
  icon: LucideIcon;
  testId: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex gap-3 rounded-3xl border p-4 text-sm",
        tone === "warning" ? "border-warning/30 bg-warning-soft text-warning" : "border-danger/30 bg-danger-soft text-danger",
      )}
      data-testid={testId}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function Section({
  icon: Icon,
  title,
  hint,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-3xl border bg-card p-5 shadow-soft">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Icon className="size-5 text-brand" aria-hidden />
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

async function PlannedOffers({ offers, timeZone }: { offers: ScheduledOffer[]; timeZone: string }) {
  const t = await getTranslations("Campaigns");
  const format = await getFormatter();
  return (
    <div className="space-y-3 border-t pt-5">
      <h3 className="font-bold">{t("planned.title")}</h3>
      <ul className="divide-y rounded-2xl border" data-testid="planned-offers">
        {offers.map((offer) => (
          <li key={offer.id} className="flex items-start gap-3 p-4">
            <CalendarClock className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold">
                {format.dateTime(new Date(offer.scheduledAt), {
                  timeZone,
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
              <p className="text-sm break-words whitespace-pre-line" dir="auto">
                {offer.message}
              </p>
            </div>
            <CancelOfferButton campaignId={offer.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}

async function SlowDays({ overview }: { overview: CampaignsOverview }) {
  const t = await getTranslations("Campaigns");
  const full = overview.slowDays.length >= MAX_SLOW_DAY_MESSAGES;
  return (
    <div className="space-y-4">
      {overview.slowDays.length > 0 ? (
        <ul className="divide-y rounded-2xl border" data-testid="slow-days">
          {overview.slowDays.map((item) => (
            <SlowDayItem key={`${item.id}-${item.message}-${item.hour}-${item.weekdays.join()}`} item={item} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("slowDay.empty")}</p>
      )}
      <NewSlowDay disabled={full} />
      {full && <p className="text-center text-sm text-muted-foreground">{t("slowDay.max", { max: MAX_SLOW_DAY_MESSAGES })}</p>}
    </div>
  );
}

const TYPE_ICONS: Record<HistoryEntry["type"], LucideIcon> = {
  manual: Megaphone,
  birthday: Cake,
  slow_day: CalendarDays,
};

async function CampaignHistory({ entries, timeZone }: { entries: HistoryEntry[]; timeZone: string }) {
  const t = await getTranslations("Campaigns");
  const format = await getFormatter();
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <History className="size-5 text-brand" aria-hidden />
        {t("history.title")}
      </h2>
      {entries.length === 0 ? (
        <p className="rounded-3xl border border-dashed bg-card/60 p-6 text-center text-sm text-muted-foreground">
          {t("history.empty")}
        </p>
      ) : (
        <ul className="divide-y rounded-3xl border bg-card shadow-soft" data-testid="campaign-history">
          {entries.map((entry) => {
            const Icon = TYPE_ICONS[entry.type];
            return (
              <li key={entry.id} className="flex gap-3 p-4">
                <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{t(`history.types.${entry.type}`)}</span>
                    <span>
                      {format.dateTime(new Date(entry.sentAt), {
                        timeZone,
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </p>
                  <p className="text-sm break-words whitespace-pre-line" dir="auto">
                    {entry.message}
                  </p>
                  <HistoryStatus entry={entry} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

async function HistoryStatus({ entry }: { entry: HistoryEntry }) {
  const t = await getTranslations("Campaigns");
  if (entry.status === "failed") {
    return (
      <p className="text-sm font-medium text-destructive" data-testid="history-status">
        {t(`history.notSent.${entry.error === "missed" || entry.error === "not_active" || entry.error === "daily_limit" ? entry.error : "other"}`)}
      </p>
    );
  }
  return (
    <p className="text-sm" data-testid="history-status">
      <span className="font-medium">{t("history.recipients", { count: entry.recipients })}</span>
      <span className="text-muted-foreground"> · {t("history.inWallet", { count: entry.walletCount })}</span>
      {entry.status === "sending" && <span className="text-warning"> · {t("history.sending")}</span>}
      {entry.status === "sent" && (entry.pushFailed > 0 || entry.error === "wallet_push_incomplete") && (
        <span className="text-warning"> · {t("history.someNotNotified")}</span>
      )}
    </p>
  );
}
