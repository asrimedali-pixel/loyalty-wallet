import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { hasPaid } from "@/lib/data/merchant";
import { requireMerchant } from "../merchant-gate";
import { PayView } from "./pay-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pay");
  return { title: t("title") };
}

/**
 * "Pay my subscription": how the owner pays by bank transfer (manual payment).
 * Open even when the dashboard is blocked. The bank details come only from
 * the PAYMENT_* settings (src/lib/billing/bank-details.ts) and are shown only
 * here, to the logged-in owner. You then record the payment in /admin.
 */
export default function PayPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-4xl animate-pulse rounded-3xl bg-muted" />}>
      <PayContent />
    </Suspense>
  );
}

async function PayContent() {
  const { role, merchant, access } = await requireMerchant({ allowBlocked: true });
  const t = await getTranslations("Pay");
  const tCommon = await getTranslations("Common");
  const back = (
    <Link
      href="/dashboard"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
      {tCommon("back")}
    </Link>
  );
  if (role !== "owner") {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        {back}
        <p className="rounded-3xl border bg-card p-6 text-center">{t("ownerOnly")}</p>
      </div>
    );
  }

  const paid = await hasPaid(merchant.id);
  return (
    <div className="mx-auto max-w-4xl space-y-6" data-testid="pay">
      {back}
      <PayView merchant={merchant} active={access.active} paid={paid} />
    </div>
  );
}
