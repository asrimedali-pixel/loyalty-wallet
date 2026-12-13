import { z } from "zod";

import { HEX_COLOR_PATTERN } from "@/lib/colors";
import { isReservedSlug, SLUG_PATTERN } from "./slug";

/**
 * Form rules for creating a business and designing its card.
 * Used twice: in the browser (instant feedback) and on the server (the real
 * check, because anything coming from a browser can be faked).
 *
 * Error messages are translation keys from the "Validation" section of
 * messages/ar.json and messages/fr.json.
 */

export const MERCHANT_CATEGORIES = [
  "beauty_salon",
  "barbershop",
  "cafe",
  "restaurant",
  "bakery",
  "clothing",
  "other",
] as const;

export type MerchantCategory = (typeof MERCHANT_CATEGORIES)[number];

export const MIN_STAMPS = 2;
export const MAX_STAMPS = 20;

export const cardDesignSchema = z.object({
  name: z.string().trim().min(2, "nameTooShort").max(80, "nameTooLong"),
  category: z.enum(MERCHANT_CATEGORIES, { error: "categoryRequired" }),
  city: z.string().trim().max(60, "cityTooLong").default(""),
  brandColor: z.string().regex(HEX_COLOR_PATTERN, "invalidColor"),
  cardTitle: z.string().trim().min(1, "cardTitleRequired").max(40, "cardTitleTooLong"),
  stampsRequired: z.coerce
    .number({ error: "stampsRange" })
    .int("stampsRange")
    .min(MIN_STAMPS, "stampsRange")
    .max(MAX_STAMPS, "stampsRange"),
  rewardText: z.string().trim().min(1, "rewardRequired").max(80, "rewardTooLong"),
});

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_PATTERN, "invalidSlug")
  .refine((slug) => !isReservedSlug(slug), "reservedSlug");

export const onboardingSchema = cardDesignSchema.extend({ slug: slugSchema });

export type CardDesignInput = z.input<typeof cardDesignSchema>;
export type CardDesign = z.output<typeof cardDesignSchema>;
export type OnboardingInput = z.input<typeof onboardingSchema>;
export type OnboardingData = z.output<typeof onboardingSchema>;

/** Which fields belong to which onboarding step (to validate step by step). */
export const ONBOARDING_STEPS = [
  ["name", "category", "city", "slug"],
  ["brandColor"],
  ["stampsRequired", "rewardText", "cardTitle"],
  [], // the offer (monthly / yearly): always valid, monthly by default
] as const satisfies ReadonlyArray<ReadonlyArray<keyof OnboardingInput>>;

export type FieldErrors = Partial<Record<string, string>>;

/** Turns Zod's error list into { fieldName: "translationKey" } (first error per field). */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    result[field] ??= issue.message;
  }
  return result;
}
