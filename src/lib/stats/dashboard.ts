/**
 * Small calculations behind the dashboard numbers (Phase 5). The counting
 * itself happens in the database (dashboard_stats, visits_per_day).
 */

/** Share of customers who came back (2+ visits) among those who came at least once, in %. */
export function returningRate(visitors: number, returning: number): number | null {
  if (visitors <= 0) return null;
  return Math.round((Math.min(returning, visitors) / visitors) * 100);
}

/** Visits x average ticket, in DH (null until the owner enters the ticket). */
export function extraRevenue(visits: number, averageTicket: number | null): number | null {
  if (averageTicket === null || averageTicket <= 0) return null;
  return Math.round(visits * averageTicket);
}

export type DayVisits = { day: string; visits: number };

export type ChartBar = DayVisits & {
  /** Bar height, 0-100 (% of the busiest day). */
  height: number;
  /** Show the date under this bar (first day, then every 7 days, and today). */
  labelled: boolean;
};

export function chartBars(days: DayVisits[]): { bars: ChartBar[]; max: number; total: number } {
  const max = Math.max(0, ...days.map((entry) => entry.visits));
  const total = days.reduce((sum, entry) => sum + entry.visits, 0);
  const last = days.length - 1;
  const bars = days.map((entry, index) => ({
    ...entry,
    height: max === 0 ? 0 : Math.max(entry.visits > 0 ? 4 : 0, Math.round((entry.visits / max) * 100)),
    labelled: index === last || (index % 7 === 0 && last - index >= 4),
  }));
  return { bars, max, total };
}

/** Customers list: 25 per page. */
export const CUSTOMERS_PER_PAGE = 25;

/** "?page=3" -> 3 (1 when missing or wrong). */
export function pageNumber(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}

/** "?q= amina " -> "amina" (at most 80 characters). */
export function searchText(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : (value ?? "")).trim().slice(0, 80);
}
