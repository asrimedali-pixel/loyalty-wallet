import "server-only";

import { getLocale } from "next-intl/server";

import { redirect } from "@/i18n/navigation";
import { getMyMerchantContext, getSessionUser, isPlatformAdmin, type MerchantContext } from "@/lib/data/merchant";

/**
 * For owner/staff pages: returns the user's business, or sends them where they
 * belong (login page if logged out, the admin panel for a super admin without
 * a business, onboarding if they have no business yet, and the "blocked"
 * screen when the subscription has ended or the business is suspended).
 */
export async function requireMerchant(options: { allowBlocked?: boolean } = {}): Promise<MerchantContext> {
  const locale = await getLocale();
  if (!(await getSessionUser())) redirect({ href: "/login", locale });
  const context = await getMyMerchantContext();
  if (!context) {
    if (await isPlatformAdmin()) redirect({ href: "/admin", locale });
    redirect({ href: "/onboarding", locale });
  }
  if (!context!.access.active && !options.allowBlocked) redirect({ href: "/dashboard/blocked", locale });
  return context!;
}
