import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { requireMerchant } from "../merchant-gate";
import { ScanStation } from "./scan-station";

/** At the counter (owner and staff): scan a card, add stamps, give the reward. */
export default function ScanPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-[32rem] max-w-md animate-pulse rounded-3xl bg-muted" />}>
      <ScanContent />
    </Suspense>
  );
}

async function ScanContent() {
  const { role, merchant } = await requireMerchant();
  const t = await getTranslations("Scan");
  const tCommon = await getTranslations("Common");

  return (
    <div className="mx-auto max-w-md space-y-5">
      {role === "owner" && (
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tCommon("back")}
        </Link>
      )}
      <div>
        <p className="text-sm text-muted-foreground" data-testid="scan-business">
          {merchant.name}
          {role === "staff" && ` · ${t("staffBadge")}`}
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <ScanStation brandColor={merchant.brand_color} />
    </div>
  );
}
