import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { DesignerSkeleton } from "@/components/card-designer/designer-skeleton";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeader } from "@/components/layout/site-header";
import { redirect } from "@/i18n/navigation";
import { getMyMerchantContext, getSessionUser } from "@/lib/data/merchant";
import { getSiteHost } from "@/lib/env";
import { OnboardingWizard } from "./onboarding-wizard";

export default function OnboardingPage() {
  const t = useTranslations("Onboarding");
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader>
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto max-w-5xl px-4 pt-2 pb-16">
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 mb-6 text-muted-foreground">{t("subtitle")}</p>
        <Suspense fallback={<DesignerSkeleton />}>
          <OnboardingGate />
        </Suspense>
      </main>
    </div>
  );
}

/** Only logged-in people WITHOUT a business see the wizard. */
async function OnboardingGate() {
  const locale = await getLocale();
  if (!(await getSessionUser())) redirect({ href: "/login", locale });
  if (await getMyMerchantContext()) redirect({ href: "/dashboard", locale });
  return <OnboardingWizard siteHost={getSiteHost()} />;
}
