import "server-only";

import { getLocale } from "next-intl/server";

import { redirect } from "@/i18n/navigation";
import { getMyMerchantContext, getSessionUser, type MerchantContext } from "@/lib/data/merchant";

/**
 * For owner pages: returns the user's business, or sends them where they belong
 * (login page if logged out, onboarding if they have no business yet).
 */
export async function requireMerchant(): Promise<MerchantContext> {
  const locale = await getLocale();
  if (!(await getSessionUser())) redirect({ href: "/login", locale });
  const context = await getMyMerchantContext();
  if (!context) redirect({ href: "/onboarding", locale });
  return context!;
}
