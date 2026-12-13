"use client";

import { useFormatter, useTranslations } from "next-intl";

import { FormField } from "@/components/card-designer/form-field";
import { cn } from "@/lib/utils";
import { CAMPAIGN_MESSAGE_MAX, hourLabel, SEND_HOURS, WEEKDAYS } from "@/lib/validation/campaign";

/** Pieces shared by the offer, birthday and slow-day forms. */

export const selectClass =
  "h-12 w-full rounded-xl border border-input bg-background/60 px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-destructive";

const textareaClass =
  "block min-h-28 w-full resize-y rounded-xl border border-input bg-background/60 px-4 py-3 text-base leading-relaxed shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-destructive";

/** The message box, with a letter counter and optional ready-made ideas. */
export function MessageField({
  id,
  label,
  value,
  error,
  placeholder,
  suggestions = [],
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  placeholder?: string;
  suggestions?: string[];
  onChange: (value: string) => void;
}) {
  const t = useTranslations("Campaigns");
  const length = value.trim().length;
  return (
    <FormField id={id} label={label} error={error}>
      <textarea
        id={id}
        value={value}
        rows={3}
        maxLength={CAMPAIGN_MESSAGE_MAX + 20}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-count`}
        className={textareaClass}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
        data-testid={`${id}-input`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {suggestions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-muted-foreground">{t("ideas")}</span>
            {suggestions.map((idea, index) => (
              <button
                key={idea}
                type="button"
                className="rounded-full border bg-secondary/60 px-3 py-1 text-xs font-medium hover:bg-secondary"
                onClick={() => onChange(idea)}
                data-testid={`${id}-idea-${index}`}
              >
                {t("idea", { number: index + 1 })}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <span
          id={`${id}-count`}
          className={cn(
            "text-xs tabular-nums",
            length > CAMPAIGN_MESSAGE_MAX ? "font-bold text-destructive" : "text-muted-foreground",
          )}
          dir="ltr"
        >
          {length}/{CAMPAIGN_MESSAGE_MAX}
        </span>
      </div>
    </FormField>
  );
}

/** 08:00 ... 22:00 */
export function HourSelect({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  error?: string;
  onChange: (hour: number) => void;
}) {
  return (
    <FormField id={id} label={label} error={error}>
      <select
        id={id}
        className={selectClass}
        value={value}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(Number(event.target.value))}
        data-testid={`${id}-select`}
      >
        {SEND_HOURS.map((hour) => (
          <option key={hour} value={hour}>
            {hourLabel(hour)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

/** A day's name: 1 = Monday ... 7 = Sunday (2024-01-01 was a Monday). */
export function useWeekdayName() {
  const format = useFormatter();
  return (day: number, width: "long" | "short" = "long") =>
    format.dateTime(new Date(Date.UTC(2024, 0, day, 12)), { weekday: width, timeZone: "UTC" });
}

/** Tick boxes for the days of the week. */
export function WeekdayPicker({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: number[];
  error?: string;
  onChange: (days: number[]) => void;
}) {
  const weekdayName = useWeekdayName();
  return (
    <FormField id={id} label={label} error={error}>
      <div id={id} role="group" aria-label={label} className="flex flex-wrap gap-2">
        {WEEKDAYS.map((day) => {
          const checked = value.includes(day);
          return (
            <label
              key={day}
              className={cn(
                "flex h-10 cursor-pointer items-center rounded-xl border px-3 text-sm font-medium transition select-none",
                "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40",
                checked ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() =>
                  onChange(checked ? value.filter((other) => other !== day) : [...value, day].sort((a, b) => a - b))
                }
                data-testid={`${id}-day-${day}`}
              />
              {weekdayName(day)}
            </label>
          );
        })}
      </div>
    </FormField>
  );
}

/** On / off switch for automatic messages. */
export function ActiveSwitch({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-3 text-sm font-medium">
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        data-testid={`${id}-switch`}
      />
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/40",
          checked ? "bg-primary" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute size-5 rounded-full bg-white shadow transition-all",
            checked ? "start-[1.375rem]" : "start-0.5",
          )}
        />
      </span>
      {label}
    </label>
  );
}

/** Roughly how the message looks on a locked phone. */
export function LockScreenPreview({
  businessName,
  logoUrl,
  brandColor,
  message,
}: {
  businessName: string;
  logoUrl: string | null;
  brandColor: string;
  message: string;
}) {
  const t = useTranslations("Campaigns");
  const text = message.trim() || t("preview.empty");
  return (
    <figure className="space-y-2" data-testid="lock-screen-preview">
      <figcaption className="text-xs font-medium text-muted-foreground">{t("preview.label")}</figcaption>
      <div className="rounded-[28px] border border-white/10 bg-gradient-to-b from-surface-raised via-card to-background p-4 pt-6">
        <p className="text-center text-4xl font-semibold text-white/90 tabular-nums" dir="ltr" aria-hidden>
          9:41
        </p>
        <div className="mt-5 flex gap-3 rounded-2xl bg-white/80 p-3 text-slate-900 shadow-lg backdrop-blur">
          <span
            className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg text-sm font-bold text-white"
            style={{ backgroundColor: brandColor }}
            aria-hidden
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-full object-cover" />
            ) : (
              businessName.trim().charAt(0).toUpperCase()
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center justify-between gap-2 text-sm">
              <bdi className="truncate font-semibold">{businessName}</bdi>
              <span className="shrink-0 text-xs text-slate-600">{t("preview.now")}</span>
            </p>
            <p className={cn("text-sm break-words whitespace-pre-line", !message.trim() && "text-slate-500")} dir="auto">
              {text}
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}

/** Translates an error key from the server (or falls back to the generic message). */
export function useCampaignErrorText() {
  const t = useTranslations("Campaigns");
  return (key?: string) => (key && t.has(`errors.${key}` as never) ? t(`errors.${key}` as never) : t("errors.generic"));
}
