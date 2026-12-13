import { Sparkles, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { DesignerSkeleton } from "@/components/card-designer/designer-skeleton";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeader } from "@/components/layout/site-header";
import { pricing, toPlanId } from "@/config/pricing";
import { redirect } from "@/i18n/navigation";
import { PLAN_COOKIE } from "@/lib/billing/plan-cookie";
import { getMyMerchantContext, getSessionUser } from "@/lib/data/merchant";
import { getSiteHost } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { OnboardingWizard } from "./onboarding-wizard";
import { StaffConfirm } from "./staff-confirm";

export default function OnboardingPage() {
  const t = useTranslations("Onboarding");
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader>
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto max-w-5xl px-4 pt-8 pb-16">
        <p className="rise-in mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1 text-sm font-medium text-gold-light">
          <Sparkles className="size-4" aria-hidden />
          {t("trialStarted", { days: pricing.trialDays })}
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 mb-8 text-muted-foreground">{t("subtitle")}</p>
        <Suspense fallback={<DesignerSkeleton />}>
          <OnboardingGate />
        </Suspense>
      </main>
    </div>
  );
}

/**
 * Only logged-in people WITHOUT a business see the wizard. Someone the owner
 * added to their team joins it here, on their first visit after logging in.
 */
async function OnboardingGate() {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) redirect({ href: "/login", locale });
  if (await getMyMerchantContext()) redirect({ href: "/dashboard", locale });
  const invite = await acceptStaffInvite();
  if (invite === "joined") redirect({ href: "/dashboard", locale });
  // Invited, but logged in with a password: the email link confirms it's really them.
  if (invite === "confirm_email") return <StaffConfirm email={user!.email} />;

  const t = await getTranslations("Onboarding");
  // The offer clicked on the home page, kept during the sign-up (or monthly).
  const initialPlan = toPlanId((await cookies()).get(PLAN_COOKIE)?.value);
  return (
    <>
      <p
        className="mb-6 flex items-start gap-2 rounded-2xl border bg-card/60 p-3 text-sm text-muted-foreground"
        data-testid="staff-hint"
      >
        <UsersRound className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{t("staffHint", { email: user!.email })}</span>
      </p>
      <OnboardingWizard siteHost={getSiteHost()} initialPlan={initialPlan} />
    </>
  );
}

/**
 * "joined" when the owner of a business had added this person's email,
 * "confirm_email" when they were added but logged in with a password.
 */
async function acceptStaffInvite(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_staff_invite");
  if (error) console.error("Could not check team invitations:", error.message);
  return data;
}
