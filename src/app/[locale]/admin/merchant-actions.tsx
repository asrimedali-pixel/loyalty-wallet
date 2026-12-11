"use client";

import { Ban, Banknote, Check, CirclePlay, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/card-designer/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { newRequestId } from "@/lib/request-id";
import { adminPaymentSchema, MANUAL_METHODS, PAID_PLANS, suggestPaidUntil } from "@/lib/validation/billing";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { selectClass } from "../dashboard/campaigns/message-field";
import { recordPayment, setMerchantStatus } from "./actions";

type Props = {
  merchantId: string;
  name: string;
  status: "active" | "suspended";
  plan: "trial" | "starter" | "pro";
  paidUntil: string;
  today: string;
};

/** Suspend / activate a business, and record a payment for it. */
export function MerchantActions(props: Props) {
  const t = useTranslations("Admin");
  const [paying, setPaying] = useState(false);
  const [pending, startTransition] = useTransition();
  const suspending = props.status === "active";

  function toggleStatus() {
    const question = suspending ? t("suspendConfirm", { name: props.name }) : t("activateConfirm", { name: props.name });
    if (!window.confirm(question)) return;
    startTransition(async () => {
      const result = await setMerchantStatus(props.merchantId, suspending ? "suspended" : "active");
      if (result.ok) toast.success(suspending ? t("suspended") : t("activated"));
      else toast.error(t(`errors.${result.error ?? "generic"}`));
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => setPaying((open) => !open)} data-testid="record-payment">
          <Banknote aria-hidden />
          {t("recordPayment")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={suspending ? "text-destructive hover:text-destructive" : undefined}
          disabled={pending}
          onClick={toggleStatus}
          data-testid={suspending ? "suspend" : "activate"}
        >
          {suspending ? <Ban aria-hidden /> : <CirclePlay aria-hidden />}
          {suspending ? t("suspend") : t("activate")}
        </Button>
      </div>
      {paying && <PaymentForm {...props} onDone={() => setPaying(false)} />}
    </div>
  );
}

function PaymentForm({ merchantId, plan, paidUntil, today, onDone }: Props & { onDone: () => void }) {
  const t = useTranslations("Admin");
  const [requestId] = useState(() => newRequestId());
  const [values, setValues] = useState({
    amount: "",
    paidOn: today,
    paidUntil: suggestPaidUntil(paidUntil, today, 1),
    method: "cash" as (typeof MANUAL_METHODS)[number],
    plan: (plan === "trial" ? "starter" : plan) as (typeof PAID_PLANS)[number],
    reference: "",
    note: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();
  const id = (field: string) => `${merchantId}-${field}`;

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function submit() {
    const input = { ...values, merchantId, requestId };
    const check = adminPaymentSchema.safeParse(input);
    if (!check.success) {
      setErrors(toFieldErrors(check.error));
      return;
    }
    startTransition(async () => {
      const result = await recordPayment(input);
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(t(`errors.${result.error ?? "generic"}`));
        return;
      }
      toast.success(t("paymentRecorded"));
      onDone();
    });
  }

  return (
    <form
      noValidate
      className="grid gap-3 rounded-2xl border bg-secondary/40 p-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      data-testid="payment-form"
    >
      <FormField id={id("amount")} label={t("amount")} error={errors.amount}>
        <Input
          id={id("amount")}
          inputMode="decimal"
          dir="ltr"
          placeholder="199"
          autoComplete="off"
          value={values.amount}
          aria-invalid={Boolean(errors.amount)}
          onChange={(event) => set("amount", event.target.value)}
          data-testid="payment-amount"
        />
      </FormField>
      <FormField id={id("paidOn")} label={t("paidOn")} error={errors.paidOn}>
        <Input
          id={id("paidOn")}
          type="date"
          dir="ltr"
          value={values.paidOn}
          aria-invalid={Boolean(errors.paidOn)}
          onChange={(event) => set("paidOn", event.target.value)}
        />
      </FormField>
      <FormField id={id("paidUntil")} label={t("newPaidUntil")} error={errors.paidUntil}>
        <Input
          id={id("paidUntil")}
          type="date"
          dir="ltr"
          value={values.paidUntil}
          aria-invalid={Boolean(errors.paidUntil)}
          onChange={(event) => set("paidUntil", event.target.value)}
          data-testid="payment-paid-until"
        />
        <div className="flex flex-wrap gap-1">
          {[1, 3, 6, 12].map((months) => (
            <Button
              key={months}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set("paidUntil", suggestPaidUntil(paidUntil, today, months))}
            >
              {t("plusMonths", { months })}
            </Button>
          ))}
        </div>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id={id("method")} label={t("method")}>
          <select
            id={id("method")}
            className={selectClass}
            value={values.method}
            onChange={(event) => set("method", event.target.value as (typeof MANUAL_METHODS)[number])}
          >
            {MANUAL_METHODS.map((method) => (
              <option key={method} value={method}>
                {t(`methods.${method}`)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={id("plan")} label={t("plan")}>
          <select
            id={id("plan")}
            className={selectClass}
            value={values.plan}
            onChange={(event) => set("plan", event.target.value as (typeof PAID_PLANS)[number])}
          >
            {PAID_PLANS.map((code) => (
              <option key={code} value={code}>
                {t(`plans.${code}`)}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <FormField id={id("reference")} label={t("reference")} optional error={errors.reference}>
        <Input
          id={id("reference")}
          autoComplete="off"
          maxLength={100}
          placeholder={t("referencePlaceholder")}
          value={values.reference}
          onChange={(event) => set("reference", event.target.value)}
        />
      </FormField>
      <FormField id={id("note")} label={t("note")} optional error={errors.note}>
        <Input
          id={id("note")}
          autoComplete="off"
          maxLength={300}
          value={values.note}
          onChange={(event) => set("note", event.target.value)}
        />
      </FormField>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending} data-testid="payment-submit">
          <Check aria-hidden />
          {pending ? t("saving") : t("savePayment")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          <X aria-hidden />
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
