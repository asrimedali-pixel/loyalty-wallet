import { CalendarCheck, Mail, MessageCircle, TriangleAlert } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { PlanPrice } from "@/components/billing/plan-price";
import { CopyButton } from "@/components/layout/copy-button";
import { Button } from "@/components/ui/button";
import { pricing, type PlanId } from "@/config/pricing";
import { canReceiveTransfers, compact, getBankDetails } from "@/lib/billing/bank-details";
import { getSupportContact, whatsappWithMessage } from "@/lib/billing/support";
import { cn } from "@/lib/utils";

/** The page itself, from the business's offer and dates (bank and WhatsApp come from the settings). */
export async function PayView({
  merchant,
  active,
  paid,
}: {
  merchant: { name: string; plan: PlanId; paid_until: string };
  active: boolean;
  paid: boolean;
}) {
  const t = await getTranslations("Pay");
  const tPlans = await getTranslations("Plans");
  const tDashboard = await getTranslations("Dashboard");
  const format = await getFormatter();
  const plan = pricing.plans[merchant.plan];
  const planName = tPlans(`${merchant.plan}.name`);
  const amount = tPlans("price", { amount: format.number(plan.price) });
  const date = format.dateTime(new Date(`${merchant.paid_until}T12:00:00Z`), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const status = !active
    ? t("endedOn", { date })
    : paid
      ? tDashboard("paidUntil", { date })
      : tDashboard("trialUntil", { date });

  const bank = getBankDetails();
  const support = getSupportContact();
  const receiptMessage = t("whatsappMessage", { business: merchant.name, plan: planName, amount });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium",
            active
              ? "border-gold/25 bg-secondary text-secondary-foreground"
              : "border-danger/25 bg-danger-soft text-danger",
          )}
          data-testid="pay-status"
        >
          <CalendarCheck className="size-4" aria-hidden />
          {status}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-5">
        <section className="space-y-4 rounded-3xl border border-gold/30 bg-card p-6 shadow-soft md:col-span-2 md:self-start">
          <p className="text-sm font-medium text-muted-foreground">{t("yourPlan")}</p>
          <h2 className="font-heading text-2xl font-bold" data-testid="pay-plan">
            {planName}
          </h2>
          <PlanPrice id={merchant.plan} size="md" gold />
          <p className="text-xs text-muted-foreground">{t("changePlan")}</p>
        </section>

        <section className="rounded-3xl border bg-card p-6 shadow-soft md:col-span-3">
          <h2 className="mb-5 text-lg font-bold">{t("stepsTitle")}</h2>
          <ol className="space-y-6">
            <Step number={1} text={t("steps.transfer", { amount })}>
              {canReceiveTransfers(bank) ? (
                <dl
                  className="mt-3 divide-y divide-border rounded-2xl border bg-background/50 text-sm"
                  data-testid="bank-details"
                >
                  <BankRow label={t("holder")} value={bank.holder} />
                  <BankRow label={t("bank")} value={bank.bank} />
                  <BankRow label={t("rib")} value={bank.rib} mono copy={{ label: t("copy"), copied: t("copied") }} />
                  <BankRow label={t("iban")} value={bank.iban} mono copy={{ label: t("copy"), copied: t("copied") }} />
                  <BankRow label={t("swift")} value={bank.swift} mono />
                </dl>
              ) : (
                <p
                  className="mt-3 flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning-soft p-3 text-sm text-warning"
                  data-testid="no-bank"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {t("noBank")}
                </p>
              )}
            </Step>
            <Step number={2} text={t("steps.receipt")}>
              {support.whatsappUrl ? (
                <Button asChild size="lg" className="mt-3">
                  <a
                    href={whatsappWithMessage(support.whatsappUrl, receiptMessage)}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="send-receipt"
                  >
                    <MessageCircle aria-hidden />
                    {t("sendReceipt")}
                  </a>
                </Button>
              ) : (
                support.email && (
                  <Button asChild variant="outline" size="lg" className="mt-3">
                    <a
                      href={`mailto:${support.email}?subject=${encodeURIComponent(t("title"))}&body=${encodeURIComponent(receiptMessage)}`}
                      data-testid="send-receipt-email"
                    >
                      <Mail aria-hidden />
                      {t("sendReceiptEmail")}
                    </a>
                  </Button>
                )
              )}
            </Step>
            <Step number={3} text={t("steps.activated")} />
          </ol>
        </section>
      </div>
    </>
  );
}

function Step({ number, text, children }: { number: number; text: string; children?: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full bg-gold-gradient text-sm font-bold text-primary-foreground shadow-gold"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="font-medium">{text}</p>
        {children}
      </div>
    </li>
  );
}

function BankRow({
  label,
  value,
  mono = false,
  copy,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
  copy?: { label: string; copied: string };
}) {
  if (!value) return null;
  return (
    <div className="px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
        <bdi dir="ltr" className={cn("min-w-0 font-semibold break-all", mono && "font-mono tracking-wide")}>
          {value}
        </bdi>
        {copy && <CopyButton value={compact(value)} label={copy.label} copiedLabel={copy.copied} />}
      </dd>
    </div>
  );
}
