import { getFormatter, getTranslations } from "next-intl/server";

import { chartBars, type DayVisits } from "@/lib/stats/dashboard";

/**
 * Visits per day, last 30 days. Plain HTML bars (one color, no legend: a
 * single series), a tooltip per bar on hover/focus, and a hidden table for
 * screen readers. Bars run in reading order (right to left in Darija).
 */
export async function VisitsChart({ days }: { days: DayVisits[] }) {
  const t = await getTranslations("Stats");
  const format = await getFormatter();
  const { bars, max, total } = chartBars(days);
  const dayLabel = (day: string) =>
    format.dateTime(new Date(`${day}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <figure className="space-y-3" data-testid="visits-chart">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-bold">{t("chartTitle")}</span>
        <span className="text-sm text-muted-foreground">{t("chartTotal", { count: total })}</span>
      </figcaption>

      <div className="relative" aria-hidden>
        {/* Recessive guide lines: the busiest day and the middle. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 border-t border-dashed border-border" />
        <div className="pointer-events-none absolute inset-x-0 top-20 border-t border-dashed border-border/60" />
        {max > 0 && (
          <span className="absolute -top-2.5 end-0 bg-card ps-1 text-xs text-muted-foreground tabular-nums">{max}</span>
        )}
        <div className="flex h-40 items-end gap-0.5 border-b border-foreground/20">
          {bars.map((bar) => (
            <div
              key={bar.day}
              tabIndex={0}
              className="group relative flex h-full flex-1 items-end outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                className="w-full rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80"
                style={{ height: `${bar.height}%` }}
              />
              <span className="pointer-events-none absolute bottom-full start-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background shadow group-hover:block group-focus-visible:block rtl:translate-x-1/2">
                {dayLabel(bar.day)} · {t("visitsCount", { count: bar.visits })}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-0.5 text-[10px] text-muted-foreground">
          {bars.map((bar) => (
            <span key={bar.day} className="relative flex-1">
              {bar.labelled && (
                <span className="absolute start-1/2 -translate-x-1/2 whitespace-nowrap rtl:translate-x-1/2">
                  {dayLabel(bar.day)}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>{t("chartTitle")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("day")}</th>
            <th scope="col">{t("visits")}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.day}>
              <td>{dayLabel(bar.day)}</td>
              <td>{bar.visits}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="h-3" />
    </figure>
  );
}
