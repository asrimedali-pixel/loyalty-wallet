import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthShell, SignupSteps } from "@/components/auth/auth-shell";
import { ChosenPlan } from "@/components/auth/chosen-plan";
import { pricing } from "@/config/pricing";
import { Link } from "@/i18n/navigation";
import { LoginForm } from "../login/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("signupTitle", { days: pricing.trialDays }) };
}

/**
 * Sign-up (from the home page's "free trial" buttons). Same email link as the
 * login: a new email gets a new account, then the dashboard sends it to onboarding,
 * where the owner confirms the offer (monthly or yearly).
 */
export default async function SignupPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthShell
      below={
        <>
          {t("haveAccount")}{" "}
          <Link href="/login" className="font-semibold text-gold-light underline-offset-4 hover:underline">
            {t("loginLink")}
          </Link>
        </>
      }
    >
      <SignupSteps current={0} />
      {/* The offer clicked on the home page (?plan=), kept for the onboarding. */}
      <Suspense fallback={null}>
        <ChosenPlan />
      </Suspense>
      {/* The form reads ?error= from the address, which is only known at request time. */}
      <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-card/70" />}>
        <LoginForm variant="signup" />
      </Suspense>
    </AuthShell>
  );
}
