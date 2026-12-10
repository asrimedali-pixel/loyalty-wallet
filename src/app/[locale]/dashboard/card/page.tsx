import { ArrowLeft, ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DesignerSkeleton } from "@/components/card-designer/designer-skeleton";
import { Link } from "@/i18n/navigation";
import { getSiteHost } from "@/lib/env";
import type { MerchantCategory } from "@/lib/validation/merchant";
import { requireMerchant } from "../merchant-gate";
import { CardEditor } from "./card-editor";

export default async function CardPage() {
  const t = await getTranslations("CardEditor");
  const tCommon = await getTranslations("Common");
  return (
    <div>
      <Link
        href="/dashboard"
        className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowRight className="size-4 ltr:hidden" aria-hidden />
        <ArrowLeft className="size-4 rtl:hidden" aria-hidden />
        {tCommon("back")}
      </Link>
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-1 mb-6 text-muted-foreground">{t("subtitle")}</p>
      <Suspense fallback={<DesignerSkeleton />}>
        <CardEditorLoader />
      </Suspense>
    </div>
  );
}

async function CardEditorLoader() {
  const { role, merchant, program } = await requireMerchant();
  const t = await getTranslations("CardEditor");
  if (role !== "owner") {
    return <p className="rounded-3xl border bg-card p-6 text-center">{t("errors.notOwner")}</p>;
  }
  return (
    <CardEditor
      slug={merchant.slug}
      siteHost={getSiteHost()}
      initialLogoUrl={merchant.logo_url}
      initialValues={{
        name: merchant.name,
        category: merchant.category as MerchantCategory,
        city: merchant.city ?? "",
        brandColor: merchant.brand_color,
        cardTitle: program?.card_title ?? "",
        stampsRequired: program?.stamps_required ?? 10,
        rewardText: program?.reward_text ?? "",
      }}
    />
  );
}
