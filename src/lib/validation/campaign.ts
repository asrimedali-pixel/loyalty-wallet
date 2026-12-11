import { z } from "zod";

/**
 * Rules for the campaigns page (offers, birthday and slow-day messages).
 * Used in the browser (instant feedback) and on the server (the real check).
 * They match the database's own rules (Phase 4 migration).
 * Error messages are translation keys from the "Validation" section.
 */

/** Short enough for a lock screen. */
export const CAMPAIGN_MESSAGE_MAX = 150;
/** Messages go out between 08:00 and 22:00 (the business's time), never at night. */
export const FIRST_SEND_HOUR = 8;
export const LAST_SEND_HOUR = 22;
export const SEND_HOURS = Array.from(
  { length: LAST_SEND_HOUR - FIRST_SEND_HOUR + 1 },
  (_, index) => FIRST_SEND_HOUR + index,
);
/** ISO weekdays: 1 = Monday ... 7 = Sunday. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
/** At most this many slow-day messages per business. */
export const MAX_SLOW_DAY_MESSAGES = 5;

const message = z.string().trim().min(1, "messageRequired").max(CAMPAIGN_MESSAGE_MAX, "messageTooLong");

const hour = z.coerce
  .number({ error: "hourRange" })
  .int("hourRange")
  .min(FIRST_SEND_HOUR, "hourRange")
  .max(LAST_SEND_HOUR, "hourRange");

/** "2026-12-24": a real calendar day. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "dateRequired")
  .refine((value) => {
    const date = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "dateRequired");

export const offerNowSchema = z.object({ message });

export const scheduleOfferSchema = z.object({ message, date: day, hour });

export const birthdaySchema = z.object({ message, hour, active: z.boolean() });

export const slowDaySchema = z.object({
  message,
  hour,
  weekdays: z
    .array(z.coerce.number().int().min(1, "weekdaysRequired").max(7, "weekdaysRequired"))
    .min(1, "weekdaysRequired")
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  active: z.boolean().default(true),
});

export type ScheduleOfferInput = z.input<typeof scheduleOfferSchema>;
export type BirthdayInput = z.input<typeof birthdaySchema>;
export type SlowDayInput = z.input<typeof slowDaySchema>;

/** The short name kept with a campaign: the start of its message (as the database does). */
export function campaignTitle(text: string): string {
  return text.trim().replace(/\s+/g, " ").slice(0, 60);
}

/** "15:00" */
export function hourLabel(value: number): string {
  return `${String(value).padStart(2, "0")}:00`;
}
