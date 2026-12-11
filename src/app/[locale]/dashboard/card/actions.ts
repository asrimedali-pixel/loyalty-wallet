"use server";

import { refresh, updateTag } from "next/cache";

import { getMyMerchantContext } from "@/lib/data/merchant";
import { publicCardTag } from "@/lib/data/public-card";
import { formDataLogo, formDataToDesign } from "@/lib/merchant/form-data";
import { deleteLogo, normalizeLogo, uploadLogo } from "@/lib/merchant/logo";
import { createClient } from "@/lib/supabase/server";
import { scheduleCardUpdates } from "@/lib/wallet/notify";
import { cardDesignSchema, toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

export type UpdateCardResult =
  | { ok: true; logoFailed: boolean }
  | { ok: false; fieldErrors?: FieldErrors; error?: "notOwner" | "notLoggedIn" | "generic" };

/**
 * Saves the card design: business name/type/city/color, the loyalty rule, and
 * optionally a new logo (or removes it). Only the owner may do this; the
 * database rules (RLS) enforce that too.
 */
export async function updateCardDesign(formData: FormData): Promise<UpdateCardResult> {
  const parsed = cardDesignSchema.safeParse(formDataToDesign(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const data = parsed.data;

  const logoFile = formDataLogo(formData);
  const removeLogo = formData.get("removeLogo") === "1";
  let logoPng: Buffer | null = null;
  if (logoFile) {
    const logo = await normalizeLogo(logoFile);
    if (!logo.ok) return { ok: false, fieldErrors: { logo: logo.error } };
    logoPng = logo.png;
  }

  const context = await getMyMerchantContext();
  if (!context) return { ok: false, error: "notLoggedIn" };
  if (context.role !== "owner") return { ok: false, error: "notOwner" };
  // Subscription ended or business suspended: the dashboard is blocked.
  if (!context.access.active) return { ok: false, error: "generic" };
  const { merchant, program } = context;

  const supabase = await createClient();
  const merchantUpdate = await supabase
    .from("merchants")
    .update({
      name: data.name,
      category: data.category,
      city: data.city || null,
      brand_color: data.brandColor.toUpperCase(),
    })
    .eq("id", merchant.id);

  const programUpdate = program
    ? await supabase
        .from("loyalty_programs")
        .update({
          card_title: data.cardTitle,
          stamps_required: data.stampsRequired,
          reward_text: data.rewardText,
        })
        .eq("id", program.id)
    : await supabase.from("loyalty_programs").insert({
        merchant_id: merchant.id,
        card_title: data.cardTitle,
        stamps_required: data.stampsRequired,
        reward_text: data.rewardText,
      });

  if (merchantUpdate.error || programUpdate.error) {
    console.error("Card update failed:", merchantUpdate.error ?? programUpdate.error);
    return { ok: false, error: "generic" };
  }

  let logoFailed = false;
  if (logoPng) {
    const url = await uploadLogo(supabase, merchant.id, logoPng);
    const { error } = url
      ? await supabase.from("merchants").update({ logo_url: url }).eq("id", merchant.id)
      : { error: true };
    logoFailed = Boolean(error);
    if (!logoFailed) await deleteLogo(supabase, merchant.logo_url);
  } else if (removeLogo && merchant.logo_url) {
    const { error } = await supabase.from("merchants").update({ logo_url: null }).eq("id", merchant.id);
    if (!error) await deleteLogo(supabase, merchant.logo_url);
  }

  // Show the new design at once: on the public page (cached) and the dashboard.
  updateTag(publicCardTag(merchant.slug));
  refresh();
  // And on the customers' phones (Apple/Google Wallet), right after this answer.
  await scheduleCardUpdates(supabase, null, { designChanged: true });
  return { ok: true, logoFailed };
}
