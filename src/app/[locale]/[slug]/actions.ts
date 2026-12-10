"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";

import { routing, toLanguageCode, type AppLocale } from "@/i18n/routing";
import { CARD_COOKIE_MAX_AGE, cardCookieName, encodeCardKey } from "@/lib/customer/card-cookie";
import { createPublicClient } from "@/lib/supabase/public";
import { formDataToJoin, joinSchema } from "@/lib/validation/join";
import { SLUG_PATTERN } from "@/lib/validation/slug";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

export type JoinErrorKey = "phoneExists" | "notAccepting" | "busy" | "generic";
export type JoinResult = { ok: true } | { ok: false; fieldErrors?: FieldErrors; error?: JoinErrorKey };

/**
 * The customer signs up on the business page: checks the form, creates the
 * customer + card in the database, and remembers the card in this browser
 * (cookie) so the page shows it right away.
 */
export async function joinProgram(slug: string, formData: FormData): Promise<JoinResult> {
  // Hidden field that people never see: only robots fill it in.
  if (String(formData.get("website") ?? "") !== "") return { ok: false, error: "generic" };
  if (!SLUG_PATTERN.test(slug)) return { ok: false, error: "generic" };

  const parsed = joinSchema.safeParse(formDataToJoin(formData));
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const data = parsed.data;

  const { data: rows, error } = await createPublicClient().rpc("join_program", {
    p_slug: slug,
    p_name: data.name,
    p_phone: data.phone,
    p_birth_day: data.birthDay ?? null,
    p_birth_month: data.birthMonth ?? null,
    p_locale: toLanguageCode(formLocale(formData)),
    p_consent: data.consent,
  });
  if (error) {
    console.error("join_program failed:", error);
    return { ok: false, error: "generic" };
  }

  const row = rows[0];
  switch (row?.result) {
    case "created":
      if (!row.card_serial || !row.card_token) return { ok: false, error: "generic" };
      (await cookies()).set(cardCookieName(slug), encodeCardKey({ serial: row.card_serial, token: row.card_token }), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: CARD_COOKIE_MAX_AGE,
      });
      refresh();
      return { ok: true };
    case "exists":
      return { ok: false, fieldErrors: { phone: "phoneExists" } };
    case "not_accepting":
    case "not_found":
      return { ok: false, error: "notAccepting" };
    case "rate_limited":
      return { ok: false, error: "busy" };
    default:
      return { ok: false, error: "generic" };
  }
}

/** The page language the form was sent from (Darija if anything odd). */
function formLocale(formData: FormData): AppLocale {
  const value = formData.get("locale");
  return routing.locales.includes(value as AppLocale) ? (value as AppLocale) : routing.defaultLocale;
}

/** "Not your card?": forgets the card in this browser (the card itself stays). */
export async function forgetCard(slug: string): Promise<void> {
  if (!SLUG_PATTERN.test(slug)) return;
  (await cookies()).delete(cardCookieName(slug));
  refresh();
}
