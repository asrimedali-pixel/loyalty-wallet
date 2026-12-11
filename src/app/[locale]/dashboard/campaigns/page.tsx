import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { canNotifyWallets } from "@/lib/campaigns/push";
import { getCampaignsOverview } from "@/lib/data/campaigns";
import { getWalletSettings } from "@/lib/wallet/settings";
import { requireMerchant } from "../merchant-gate";
import { CampaignsView } from "./campaigns-view";

/**
 * The owner's messages to customers: offers (now or later), the birthday
 * message, "slow day" messages, and what was sent.
 */
export default function CampaignsPage() {
  return (
    <Suspense fallback={<CampaignsSkeleton />}>
      <CampaignsContent />
    </Suspense>
  );
}

/** "2026-12-24" for a moment, in a timezone. */
function localDay(timeZone: string, moment: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
}

async function CampaignsContent() {
  const { role, merchant } = await requireMerchant();
  if (role !== "owner") {
    const t = await getTranslations("Campaigns");
    return <p className="rounded-3xl border bg-card p-6 text-center">{t("ownerOnly")}</p>;
  }

  const overview = await getCampaignsOverview(merchant.id);
  const today = localDay(merchant.timezone, new Date());
  const settings = getWalletSettings();
  const wallets =
    settings.apple.mode === "live" && settings.google.mode === "live"
      ? "live"
      : canNotifyWallets(settings)
        ? "partly"
        : "test";

  return (
    <CampaignsView
      merchant={merchant}
      overview={overview}
      today={today}
      active={merchant.status === "active" && merchant.paid_until >= today}
      wallets={wallets}
    />
  );
}

function CampaignsSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6" aria-busy>
      <div className="h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
      <div className="h-24 animate-pulse rounded-3xl bg-muted" />
      <div className="h-96 animate-pulse rounded-3xl bg-card/80" />
    </div>
  );
}
