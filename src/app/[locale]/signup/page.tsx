import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthShell, SignupSteps } from "@/components/auth/auth-shell";
import { ChosenPlan } from "@/components/auth/chosen-plan";
import { pricing } from "@/config/pricing";
import { Link } from "@/i18n/navigation";
import { SignupForm } from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("signupTitle", { days: pricing.trialDays }) };
}

/**
 * Sign-up (from the home page's "free trial" buttons): owner's name, email and
 * password, or "Continue with Google". Then straight to the onboarding, where
 * the owner creates the card and confirms the offer (monthly or yearly).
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
      <SignupForm />
    </AuthShell>
  );
}
