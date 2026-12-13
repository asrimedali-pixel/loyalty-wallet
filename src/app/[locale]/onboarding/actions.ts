"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";

import { toPlanId } from "@/config/pricing";
import { routing, toLanguageCode, type AppLocale } from "@/i18n/routing";
import { PLAN_COOKIE } from "@/lib/billing/plan-cookie";
import { getSessionUser } from "@/lib/data/merchant";
import { publicCardTag } from "@/lib/data/public-card";
import { formDataLogo, formDataToDesign } from "@/lib/merchant/form-data";
import { normalizeLogo, uploadLogo } from "@/lib/merchant/logo";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema, toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

export type CreateMerchantResult =
  | { ok: true; logoFailed: boolean }
  | { ok: false; fieldErrors?: FieldErrors; error?: "alreadyHasBusiness" | "notLoggedIn" | "generic" };

/**
 * Creates the business (with the offer chosen: monthly or yearly), its owner
 * link and its loyalty program (one database call, all-or-nothing), then
 * uploads the logo if one was chosen.
 * Errors are returned as translation keys; the browser shows the text.
 */
export async function createMerchant(formData: FormData): Promise<CreateMerchantResult> {
  const parsed = onboardingSchema.safeParse({
    ...formDataToDesign(formData),
    slug: formData.get("slug"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const data = parsed.data;

  const logoFile = formDataLogo(formData);
  let logoPng: Buffer | null = null;
  if (logoFile) {
    const logo = await normalizeLogo(logoFile);
    if (!logo.ok) return { ok: false, fieldErrors: { logo: logo.error } };
    logoPng = logo.png;
  }

  if (!(await getSessionUser())) return { ok: false, error: "notLoggedIn" };

  const requestedLocale = formData.get("locale");
  const locale: AppLocale = routing.locales.includes(requestedLocale as AppLocale)
    ? (requestedLocale as AppLocale)
    : routing.defaultLocale;

  const supabase = await createClient();
  const { data: merchantId, error } = await supabase.rpc("create_merchant", {
    p_name: data.name,
    p_slug: data.slug,
    p_category: data.category,
    p_brand_color: data.brandColor.toUpperCase(),
    p_city: data.city,
    p_card_title: data.cardTitle,
    p_stamps_required: data.stampsRequired,
    p_reward_text: data.rewardText,
    p_default_locale: toLanguageCode(locale),
    p_plan: toPlanId(formData.get("plan")),
  });

  if (error) {
    if (error.code === "23505" && error.message.includes("merchants_slug_key")) {
      return { ok: false, fieldErrors: { slug: "slugTaken" } };
    }
    if (error.code === "P0001") return { ok: false, error: "alreadyHasBusiness" };
    if (error.code === "28000") return { ok: false, error: "notLoggedIn" };
    console.error("create_merchant failed:", error);
    return { ok: false, error: "generic" };
  }

  let logoFailed = false;
  if (logoPng) {
    const url = await uploadLogo(supabase, merchantId, logoPng);
    const { error: updateError } = url
      ? await supabase.from("merchants").update({ logo_url: url }).eq("id", merchantId)
      : { error: true };
    logoFailed = Boolean(updateError);
  }

  (await cookies()).delete(PLAN_COOKIE);

  // Someone may have opened this address before it existed ("not found" is cached too).
  updateTag(publicCardTag(data.slug));
  return { ok: true, logoFailed };
}
