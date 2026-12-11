import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Dashboard numbers and customer list (owners only: the database checks it). */

export type DashboardStats = {
  customers: number;
  newThisMonth: number;
  visitsTotal: number;
  visits30d: number;
  visitors: number;
  returningCustomers: number;
  rewardsTotal: number;
  rewardsThisMonth: number;
  averageTicket: number | null;
  days: { day: string; visits: number }[];
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createClient();
  const [stats, days] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.rpc("visits_per_day", { p_days: 30 }),
  ]);
  if (stats.error) throw new Error(`Could not load the statistics: ${stats.error.message}`);
  if (days.error) throw new Error(`Could not load visits per day: ${days.error.message}`);
  const row = stats.data[0];
  return {
    customers: row?.customers ?? 0,
    newThisMonth: row?.new_this_month ?? 0,
    visitsTotal: row?.visits_total ?? 0,
    visits30d: row?.visits_30d ?? 0,
    visitors: row?.visitors ?? 0,
    returningCustomers: row?.returning_customers ?? 0,
    rewardsTotal: row?.rewards_total ?? 0,
    rewardsThisMonth: row?.rewards_this_month ?? 0,
    averageTicket: row?.average_ticket_mad === null || row?.average_ticket_mad === undefined
      ? null
      : Number(row.average_ticket_mad),
    days: days.data,
  };
}

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  joinedAt: string;
  visits: number;
  lastVisitAt: string | null;
  stamps: number;
  rewards: number;
};

export async function getCustomerList(
  search: string,
  page: number,
  perPage: number,
): Promise<{ customers: CustomerRow[]; total: number }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("customer_list", {
    p_search: search || null,
    p_limit: perPage,
    p_offset: (page - 1) * perPage,
  });
  if (error) throw new Error(`Could not load customers: ${error.message}`);
  return {
    total: data[0]?.total ?? 0,
    customers: data.map((row) => ({
      id: row.customer_id,
      name: row.name,
      phone: row.phone,
      joinedAt: row.joined_at,
      visits: row.visits,
      lastVisitAt: row.last_visit_at,
      stamps: row.stamps,
      rewards: row.rewards,
    })),
  };
}
