import { Coins, Gift, Repeat, UserPlus, Users, type LucideIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { getDashboardStats } from "@/lib/data/stats";
import { extraRevenue, returningRate } from "@/lib/stats/dashboard";
import { AverageTicketForm } from "./average-ticket-form";
import { VisitsChart } from "./visits-chart";

/** Phase 5: the owner's numbers, the visits chart and the "extra revenue" card. */
export async function StatsSection() {
  const t = await getTranslations("Stats");
  const format = await getFormatter();
  const stats = await getDashboardStats();
  const rate = returningRate(stats.visitors, stats.returningCustomers);
  const revenue30d = extraRevenue(stats.visits30d, stats.averageTicket);
  const revenueTotal = extraRevenue(stats.visitsTotal, stats.averageTicket);
  const dh = (amount: number) => t("amount", { amount: format.number(amount, { maximumFractionDigits: 0 }) });

  const tiles: { key: "customers" | "newThisMonth" | "returning" | "rewards"; icon: LucideIcon; value: string; hint: string }[] = [
    {
      key: "customers",
      icon: Users,
      value: format.number(stats.customers),
      hint: t("customersHint"),
    },
    {
      key: "newThisMonth",
      icon: UserPlus,
      value: format.number(stats.newThisMonth),
      hint: t("newThisMonthHint"),
    },
    {
      key: "returning",
      icon: Repeat,
      value: rate === null ? "—" : `${format.number(rate)}%`,
      hint: t("returningHint", { returning: stats.returningCustomers, visitors: stats.visitors }),
    },
    {
      key: "rewards",
      icon: Gift,
      value: format.number(stats.rewardsTotal),
      hint: t("rewardsHint", { count: stats.rewardsThisMonth }),
    },
  ];

  return (
    <section className="space-y-4" data-testid="stats">
      <h2 className="font-bold">{t("title")}</h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ key, icon: Icon, value, hint }) => (
          <li key={key} className="flex flex-col gap-1 rounded-3xl border bg-card p-4 shadow-soft" data-testid={`stat-${key}`}>
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className="size-4 text-brand" aria-hidden />
              {t(`tiles.${key}`)}
            </span>
            <span className="text-3xl font-bold tabular-nums">{value}</span>
            <span className="text-xs text-muted-foreground">{hint}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-3xl border bg-card p-5 shadow-soft">
          <VisitsChart days={stats.days} />
        </div>

        <div className="flex flex-col gap-3 rounded-3xl border bg-card p-5 shadow-soft" data-testid="extra-revenue">
          <span className="flex items-center gap-2 font-bold">
            <Coins className="size-5 text-brand" aria-hidden />
            {t("revenueTitle")}
          </span>
          {revenue30d === null ? (
            <p className="text-sm text-muted-foreground">{t("revenueNeedsTicket")}</p>
          ) : (
            <>
              <span className="text-3xl font-bold tabular-nums" data-testid="extra-revenue-30d">
                {dh(revenue30d)}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("revenueFormula", {
                  visits: stats.visits30d,
                  ticket: format.number(stats.averageTicket ?? 0, { maximumFractionDigits: 2 }),
                })}
              </span>
              {revenueTotal !== null && (
                <span className="text-sm">{t("revenueTotal", { amount: dh(revenueTotal) })}</span>
              )}
            </>
          )}
          <div className="mt-auto border-t pt-3">
            <AverageTicketForm current={stats.averageTicket} />
          </div>
        </div>
      </div>
    </section>
  );
}
