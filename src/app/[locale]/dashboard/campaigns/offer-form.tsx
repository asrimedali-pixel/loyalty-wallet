"use client";

import { CalendarClock, Send } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/card-designer/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { newRequestId } from "@/lib/request-id";
import { offerNowSchema, scheduleOfferSchema } from "@/lib/validation/campaign";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { scheduleOffer, sendOffer } from "./actions";
import { HourSelect, LockScreenPreview, MessageField, useCampaignErrorText } from "./message-field";

type Props = {
  businessName: string;
  logoUrl: string | null;
  brandColor: string;
  customers: number;
  offersLeftToday: number;
  offersPerDay: number;
  /** Today and the last allowed day, in the business's time ("2026-12-24"). */
  today: string;
  lastDay: string;
};

/** Write an offer, see it on a lock screen, send it now or plan it. */
export function OfferForm(props: Props) {
  const t = useTranslations("Campaigns");
  const format = useFormatter();
  const errorText = useCampaignErrorText();
  const [message, setMessage] = useState("");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState(props.today);
  const [hour, setHour] = useState(10);
  const [errors, setErrors] = useState<FieldErrors>({});
  // One id per offer: a double tap (or a retry) never sends it twice.
  const [requestId, setRequestId] = useState(() => newRequestId());
  const [pending, startTransition] = useTransition();

  const limitReached = when === "now" && props.offersLeftToday <= 0;
  const ideas = [t("offer.ideas.sale"), t("offer.ideas.news"), t("offer.ideas.missYou")];

  function reset() {
    setMessage("");
    setErrors({});
    setRequestId(newRequestId());
  }

  function changeMessage(value: string) {
    setMessage(value);
    setErrors((current) => ({ ...current, message: undefined }));
    setRequestId(newRequestId());
  }

  function submitNow() {
    const check = offerNowSchema.safeParse({ message });
    if (!check.success) return setErrors(toFieldErrors(check.error));
    if (!window.confirm(t("offer.confirmSend", { count: props.customers }))) return;
    startTransition(async () => {
      const result = await sendOffer({ message, requestId });
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(errorText(result.error));
        return;
      }
      toast.success(t("offer.sent", { count: result.recipients ?? 0 }));
      reset();
    });
  }

  function submitLater() {
    const input = { message, date, hour };
    const check = scheduleOfferSchema.safeParse(input);
    if (!check.success) return setErrors(toFieldErrors(check.error));
    startTransition(async () => {
      const result = await scheduleOffer({ ...input, requestId });
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(errorText(result.error));
        return;
      }
      const at = result.scheduledAt ? new Date(result.scheduledAt) : null;
      toast.success(
        t("offer.scheduled", {
          date: at ? format.dateTime(at, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : date,
        }),
      );
      reset();
    });
  }

  return (
    <form
      noValidate
      className="grid gap-6 md:grid-cols-[minmax(0,1fr)_280px]"
      onSubmit={(event) => {
        event.preventDefault();
        if (when === "now") submitNow();
        else submitLater();
      }}
    >
      <div className="space-y-5">
        <MessageField
          id="offer-message"
          label={t("offer.messageLabel")}
          placeholder={t("offer.messagePlaceholder")}
          value={message}
          error={errors.message}
          suggestions={ideas}
          onChange={changeMessage}
        />

        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium">{t("offer.when")}</legend>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
            {(["now", "later"] as const).map((option) => (
              <label
                key={option}
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold transition has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40",
                  when === option ? "bg-gold-gradient text-primary-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                <input
                  type="radio"
                  name="offer-when"
                  value={option}
                  className="sr-only"
                  checked={when === option}
                  onChange={() => {
                    setWhen(option);
                    setErrors({});
                  }}
                  data-testid={`offer-when-${option}`}
                />
                {option === "now" ? <Send className="size-4" aria-hidden /> : <CalendarClock className="size-4" aria-hidden />}
                {t(`offer.${option}`)}
              </label>
            ))}
          </div>

          {when === "later" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="offer-date" label={t("offer.dateLabel")} error={errors.date}>
                <Input
                  id="offer-date"
                  type="date"
                  dir="ltr"
                  min={props.today}
                  max={props.lastDay}
                  value={date}
                  aria-invalid={Boolean(errors.date)}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setErrors((current) => ({ ...current, date: undefined }));
                  }}
                  data-testid="offer-date-input"
                />
              </FormField>
              <HourSelect
                id="offer-hour"
                label={t("offer.hourLabel")}
                value={hour}
                error={errors.hour}
                onChange={(value) => {
                  setHour(value);
                  setErrors((current) => ({ ...current, hour: undefined }));
                }}
              />
            </div>
          )}
        </fieldset>

        <div className="space-y-2">
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={pending || limitReached || props.customers === 0}
            data-testid="offer-submit"
          >
            {when === "now" ? <Send aria-hidden /> : <CalendarClock aria-hidden />}
            {pending
              ? t(when === "now" ? "offer.sending" : "offer.scheduling")
              : when === "now"
                ? t("offer.sendNow", { count: props.customers })
                : t("offer.schedule")}
          </Button>
          <p className={cn("text-center text-sm", limitReached ? "font-medium text-destructive" : "text-muted-foreground")}>
            {props.customers === 0
              ? t("errors.noCustomers")
              : limitReached
                ? t("offer.limitReached", { max: props.offersPerDay })
                : t("offer.offersLeft", { count: props.offersLeftToday, max: props.offersPerDay })}
          </p>
        </div>
      </div>

      <LockScreenPreview
        businessName={props.businessName}
        logoUrl={props.logoUrl}
        brandColor={props.brandColor}
        message={message}
      />
    </form>
  );
}
