"use client";

import { Pause, Pencil, Play, Plus, Save, Trash2, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { AutomaticMessage, SlowDayMessage } from "@/lib/data/campaigns";
import { birthdaySchema, hourLabel, slowDaySchema } from "@/lib/validation/campaign";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { deleteSlowDay, saveBirthday, saveSlowDay, setAutomaticActive, type CampaignResult } from "./actions";
import { ActiveSwitch, HourSelect, MessageField, useCampaignErrorText, useWeekdayName, WeekdayPicker } from "./message-field";

/** Runs a campaign action and shows the result as a small message. */
function useCampaignAction() {
  const errorText = useCampaignErrorText();
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<CampaignResult>, success: string, onDone?: (result: CampaignResult) => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(success);
      else if (!result.fieldErrors) toast.error(errorText(result.error));
      onDone?.(result);
    });
  }
  return { pending, run };
}

/** The birthday message: one per business, sent on the customer's birthday. */
export function BirthdayForm({ initial }: { initial: AutomaticMessage | null }) {
  const t = useTranslations("Campaigns");
  const [message, setMessage] = useState(initial?.message ?? t("birthday.default"));
  const [hour, setHour] = useState(initial?.hour ?? 10);
  const [active, setActive] = useState(initial?.active ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { pending, run } = useCampaignAction();

  function submit() {
    const input = { message, hour, active };
    const check = birthdaySchema.safeParse(input);
    if (!check.success) return setErrors(toFieldErrors(check.error));
    run(
      () => saveBirthday(input),
      active ? t("birthday.saved") : t("birthday.savedPaused"),
      (result) => setErrors(result.ok ? {} : (result.fieldErrors ?? {})),
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      data-testid="birthday-form"
    >
      <ActiveSwitch id="birthday-active" label={t("birthday.active")} checked={active} onChange={setActive} />
      <MessageField
        id="birthday-message"
        label={t("birthday.messageLabel")}
        value={message}
        error={errors.message}
        onChange={(value) => {
          setMessage(value);
          setErrors((current) => ({ ...current, message: undefined }));
        }}
      />
      <div className="grid items-end gap-4 sm:grid-cols-2">
        <HourSelect id="birthday-hour" label={t("birthday.hourLabel")} value={hour} error={errors.hour} onChange={setHour} />
        <Button type="submit" disabled={pending} data-testid="birthday-save">
          <Save aria-hidden />
          {pending ? t("saving") : initial ? t("save") : t("birthday.create")}
        </Button>
      </div>
    </form>
  );
}

/** Add / change a slow-day message (message, days, hour). */
function SlowDayForm({
  initial,
  onDone,
  testId,
}: {
  initial?: SlowDayMessage;
  onDone: () => void;
  testId: string;
}) {
  const t = useTranslations("Campaigns");
  const [message, setMessage] = useState(initial?.message ?? t("slowDay.default"));
  const [weekdays, setWeekdays] = useState<number[]>(initial?.weekdays ?? []);
  const [hour, setHour] = useState(initial?.hour ?? 15);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { pending, run } = useCampaignAction();
  const id = initial ? `slow-${initial.id.slice(0, 8)}` : "slow-new";

  function submit() {
    const input = { message, weekdays, hour, active: initial?.active ?? true };
    const check = slowDaySchema.safeParse(input);
    if (!check.success) return setErrors(toFieldErrors(check.error));
    run(
      () => saveSlowDay({ ...input, id: initial?.id }),
      t("slowDay.saved"),
      (result) => {
        if (result.ok) onDone();
        else setErrors(result.fieldErrors ?? {});
      },
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      data-testid={testId}
    >
      <MessageField
        id={`${id}-message`}
        label={t("slowDay.messageLabel")}
        value={message}
        error={errors.message}
        onChange={(value) => {
          setMessage(value);
          setErrors((current) => ({ ...current, message: undefined }));
        }}
      />
      <WeekdayPicker
        id={`${id}-days`}
        label={t("slowDay.daysLabel")}
        value={weekdays}
        error={errors.weekdays}
        onChange={(days) => {
          setWeekdays(days);
          setErrors((current) => ({ ...current, weekdays: undefined }));
        }}
      />
      <div className="grid items-end gap-4 sm:grid-cols-2">
        <HourSelect id={`${id}-hour`} label={t("slowDay.hourLabel")} value={hour} error={errors.hour} onChange={setHour} />
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={pending} data-testid={`${testId}-save`}>
            <Save aria-hidden />
            {pending ? t("saving") : t("save")}
          </Button>
          <Button type="button" variant="outline" disabled={pending} onClick={onDone}>
            <X aria-hidden />
            {t("cancelEdit")}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** One slow-day message: its summary, or its form while being changed. */
export function SlowDayItem({ item }: { item: SlowDayMessage }) {
  const t = useTranslations("Campaigns");
  const format = useFormatter();
  const weekdayName = useWeekdayName();
  const [editing, setEditing] = useState(false);
  const { pending, run } = useCampaignAction();

  if (editing) {
    return (
      <li className="p-4">
        <SlowDayForm initial={item} onDone={() => setEditing(false)} testId="slow-day-edit" />
      </li>
    );
  }

  return (
    <li className="space-y-3 p-4" data-testid="slow-day-item">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className={
            item.active
              ? "rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800"
              : "rounded-full bg-muted px-2.5 py-0.5 font-semibold text-muted-foreground"
          }
        >
          {item.active ? t("on") : t("paused")}
        </span>
        <span className="font-medium">
          {t("slowDay.summary", {
            days: format.list(item.weekdays.map((day) => weekdayName(day))),
            hour: hourLabel(item.hour),
          })}
        </span>
      </div>
      <p className="whitespace-pre-line break-words" dir="auto">
        {item.message}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setEditing(true)}>
          <Pencil aria-hidden />
          {t("edit")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            run(() => setAutomaticActive(item.id, !item.active), item.active ? t("pausedDone") : t("resumedDone"))
          }
          data-testid="slow-day-toggle"
        >
          {item.active ? <Pause aria-hidden /> : <Play aria-hidden />}
          {item.active ? t("pause") : t("resume")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("slowDay.deleteConfirm"))) run(() => deleteSlowDay(item.id), t("slowDay.deleted"));
          }}
          data-testid="slow-day-delete"
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
      </div>
    </li>
  );
}

/** "Add a slow-day message" button, which opens an empty form. */
export function NewSlowDay({ disabled }: { disabled: boolean }) {
  const t = useTranslations("Campaigns");
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <div className="rounded-3xl border bg-card p-4 shadow-sm">
        <SlowDayForm onDone={() => setOpen(false)} testId="slow-day-new" />
      </div>
    );
  }
  return (
    <Button type="button" variant="outline" className="w-full" disabled={disabled} onClick={() => setOpen(true)} data-testid="slow-day-add">
      <Plus aria-hidden />
      {t("slowDay.add")}
    </Button>
  );
}
