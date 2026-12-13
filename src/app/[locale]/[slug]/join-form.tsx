"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/card-designer/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formDataToJoin, joinSchema } from "@/lib/validation/join";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { joinProgram, type JoinErrorKey } from "./actions";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

const noop = () => () => {};
/** False in the server HTML, true once the page's JavaScript runs. */
function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}

const selectClass =
  "h-12 w-full rounded-xl border border-input bg-background/60 px-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-destructive";

/** The customer sign-up form: name, phone, optional birthday, consent. */
export function JoinForm({ slug, businessName }: { slug: string; businessName: string }) {
  const t = useTranslations("Join");
  const format = useFormatter();
  const locale = useLocale();
  // Until the page is ready, the button stays off: a form sent before that
  // would put the phone number in the web address.
  const hydrated = useHydrated();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<JoinErrorKey | null>(null);

  const errorText = (key?: string) =>
    key ? (t.has(`errors.${key}` as never) ? t(`errors.${key}` as never) : t("errors.generic")) : undefined;

  function submit(formData: FormData) {
    setFormError(null);
    const checked = joinSchema.safeParse(formDataToJoin(formData));
    if (!checked.success) {
      setErrors(toFieldErrors(checked.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      try {
        const result = await joinProgram(slug, formData);
        if (result.ok) {
          toast.success(t("success"));
          return;
        }
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
      } catch {
        setFormError("generic");
      }
    });
  }

  return (
    <form
      // onSubmit (not action=): React would empty the form after each try,
      // and a customer who made one typo would have to type everything again.
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) submit(new FormData(event.currentTarget));
      }}
      noValidate
      className="space-y-5"
      data-testid="join-form"
    >
      <input type="hidden" name="locale" value={locale} />
      <FormField id="name" label={t("nameLabel")} error={errorText(errors.name)}>
        <Input
          id="name"
          name="name"
          autoComplete="name"
          placeholder={t("namePlaceholder")}
          maxLength={80}
          required
          aria-invalid={Boolean(errors.name)}
        />
      </FormField>

      <FormField id="phone" label={t("phoneLabel")} error={errorText(errors.phone)}>
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          className="text-start"
          placeholder={t("phonePlaceholder")}
          maxLength={25}
          required
          aria-invalid={Boolean(errors.phone)}
        />
      </FormField>

      <FormField
        id="birthDay"
        label={t("birthdayLabel")}
        hint={t("birthdayHint")}
        error={errorText(errors.birthDay ?? errors.birthMonth)}
      >
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <select
            id="birthDay"
            name="birthDay"
            aria-label={t("day")}
            className={selectClass}
            defaultValue=""
            aria-invalid={Boolean(errors.birthDay)}
          >
            <option value="">{t("day")}</option>
            {DAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
          <select
            id="birthMonth"
            name="birthMonth"
            aria-label={t("month")}
            className={selectClass}
            defaultValue=""
            aria-invalid={Boolean(errors.birthDay)}
          >
            <option value="">{t("month")}</option>
            {MONTHS.map((month) => (
              <option key={month} value={month}>
                {format.dateTime(new Date(Date.UTC(2000, month - 1, 15)), { month: "long", timeZone: "UTC" })}
              </option>
            ))}
          </select>
        </div>
      </FormField>

      <div className="space-y-2">
        <label className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="consent"
            className="mt-0.5 size-5 shrink-0 accent-gold"
            aria-invalid={Boolean(errors.consent)}
            data-testid="join-consent"
          />
          <span>{t.rich("consent", { business: businessName, bdi: (chunks) => <bdi>{chunks}</bdi> })}</span>
        </label>
        {errors.consent && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errorText(errors.consent)}
          </p>
        )}
      </div>

      {/* Robots fill in every field; people never see this one. */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {formError && (
        <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-sm font-medium text-danger">
          {errorText(formError)}
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={pending || !hydrated} data-testid="join-submit">
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
