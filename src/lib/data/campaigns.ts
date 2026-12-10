import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/**
 * Everything the campaigns page shows (owners only: the database's rules
 * give staff nothing here).
 */

type SendRow = Database["public"]["Tables"]["campaign_sends"]["Row"];

export type Audience = {
  customers: number;
  walletCards: number;
  withBirthday: number;
  offersToday: number;
  offersPerDay: number;
};

export type AutomaticMessage = { id: string; message: string; hour: number; active: boolean };
export type SlowDayMessage = AutomaticMessage & { weekdays: number[] };
export type ScheduledOffer = { id: string; message: string; scheduledAt: string };
export type HistoryEntry = {
  id: string;
  type: SendRow["type"];
  message: string;
  status: SendRow["status"];
  error: SendRow["error"];
  recipients: number;
  walletCount: number;
  pushFailed: number;
  sentAt: string;
};

export type CampaignsOverview = {
  audience: Audience;
  birthday: AutomaticMessage | null;
  slowDays: SlowDayMessage[];
  scheduled: ScheduledOffer[];
  history: HistoryEntry[];
};

const HISTORY_LENGTH = 30;

export async function getCampaignsOverview(merchantId: string): Promise<CampaignsOverview> {
  const supabase = await createClient();
  const [audience, campaigns, sends] = await Promise.all([
    supabase.rpc("campaign_audience"),
    supabase
      .from("campaigns")
      .select("id, type, message, status, scheduled_at, weekdays, send_hour")
      .eq("merchant_id", merchantId)
      .or("type.in.(birthday,slow_day),status.eq.scheduled")
      .order("created_at"),
    supabase
      .from("campaign_sends")
      .select("id, type, message, status, error, recipients_count, wallet_count, push_failed, started_at, scheduled_for")
      .eq("merchant_id", merchantId)
      .order("started_at", { ascending: false })
      .limit(HISTORY_LENGTH),
  ]);
  if (audience.error) throw new Error(`Could not load the audience: ${audience.error.message}`);
  if (campaigns.error) throw new Error(`Could not load campaigns: ${campaigns.error.message}`);
  if (sends.error) throw new Error(`Could not load the history: ${sends.error.message}`);

  const numbers = audience.data[0];
  const rows = campaigns.data;
  const birthday = rows.find((row) => row.type === "birthday");

  return {
    audience: {
      customers: numbers?.customers ?? 0,
      walletCards: numbers?.wallet_cards ?? 0,
      withBirthday: numbers?.with_birthday ?? 0,
      offersToday: numbers?.offers_today ?? 0,
      offersPerDay: numbers?.offers_per_day ?? 3,
    },
    birthday: birthday
      ? { id: birthday.id, message: birthday.message, hour: birthday.send_hour ?? 10, active: birthday.status === "active" }
      : null,
    slowDays: rows
      .filter((row) => row.type === "slow_day")
      .map((row) => ({
        id: row.id,
        message: row.message,
        hour: row.send_hour ?? 15,
        weekdays: row.weekdays ?? [],
        active: row.status === "active",
      })),
    scheduled: rows
      .filter((row) => row.type === "manual" && row.status === "scheduled" && row.scheduled_at)
      .map((row) => ({ id: row.id, message: row.message, scheduledAt: row.scheduled_at! }))
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    history: sends.data.map((row) => ({
      id: row.id,
      type: row.type,
      message: row.message,
      status: row.status,
      error: row.error,
      recipients: row.recipients_count,
      walletCount: row.wallet_count,
      pushFailed: row.push_failed,
      sentAt: row.scheduled_for ?? row.started_at,
    })),
  };
}
