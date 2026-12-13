"use client";

import { BadgeCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { pricing, toPlanId } from "@/config/pricing";
import { PLAN_COOKIE } from "@/lib/billing/plan-cookie";

/**
 * Sign-up page: shows the offer picked on the home page (?plan=) and keeps it
 * for the onboarding, which opens right after the sign-up.
 */
export function ChosenPlan() {
  const t = useTranslations("Auth");
  const tPlans = useTranslations("Plans");
  const param = useSearchParams().get("plan");
  const plan = param ? toPlanId(param) : null;

  useEffect(() => {
    if (plan) document.cookie = `${PLAN_COOKIE}=${plan}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
  }, [plan]);

  if (!plan) return null;
  return (
    <p
      className="mx-auto mb-6 flex w-fit items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1 text-sm text-gold-light"
      data-testid="chosen-plan"
    >
      <BadgeCheck className="size-4" aria-hidden />
      {t("chosenPlan", { plan: tPlans(`${plan}.name`), days: pricing.trialDays })}
    </p>
  );
}
