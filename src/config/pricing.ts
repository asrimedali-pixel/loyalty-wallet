/*
 * ─── PRICES shown on the home page: change them here, nowhere else ──────────
 *
 * Prices are in dirhams (DH) per month. The plan names and the lines under
 * each price are text: they live in messages/ar.json and messages/fr.json
 * under "Landing" → "pricing" → "plans".
 *
 * This only changes what the home page SHOWS. Payments are still recorded by
 * hand in /admin (the plan ids "starter" and "pro" are the same as there).
 */

import type { PAID_PLANS } from "@/lib/validation/billing";

export type PlanId = (typeof PAID_PLANS)[number];

export type PricingPlan = {
  id: PlanId;
  /** Price per month, in DH. */
  monthlyPrice: number;
  /** Shown bigger, with a "most popular" label. */
  highlighted: boolean;
};

export const pricing = {
  /**
   * Days of free trial, shown on the home page and the sign-up page.
   * The real trial length is set by the database (14 days for a new
   * business): change both together.
   */
  trialDays: 14,
  plans: [
    { id: "starter", monthlyPrice: 199, highlighted: false },
    { id: "pro", monthlyPrice: 349, highlighted: true },
  ] satisfies PricingPlan[],
};
