import { z } from "zod";

import { normalizePhone } from "./phone";

/**
 * Rules for the customer sign-up form on a business's public page.
 * Checked in the browser (instant feedback) and again on the server.
 * Error messages are translation keys from the "Join.errors" section.
 */

const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().int().min(min).max(max).optional(),
  );

export const joinSchema = z
  .object({
    name: z.string().trim().min(2, "nameTooShort").max(80, "nameTooLong"),
    phone: z
      .string()
      .transform((value, context) => {
        const phone = normalizePhone(value);
        if (!phone) {
          context.addIssue({ code: "custom", message: "invalidPhone" });
          return z.NEVER;
        }
        return phone;
      }),
    birthDay: optionalNumber(1, 31),
    birthMonth: optionalNumber(1, 12),
    consent: z.boolean().refine((accepted) => accepted, "consentRequired"),
  })
  .superRefine((data, context) => {
    const { birthDay, birthMonth } = data;
    if (birthDay === undefined && birthMonth === undefined) return;
    if (birthDay === undefined || birthMonth === undefined || !isRealDate(birthDay, birthMonth)) {
      context.addIssue({ code: "custom", message: "invalidBirthday", path: ["birthDay"] });
    }
  });

export type JoinInput = z.input<typeof joinSchema>;
export type JoinData = z.output<typeof joinSchema>;

/** 29 February is allowed (people born on it still have a birthday). */
function isRealDate(day: number, month: number): boolean {
  const date = new Date(Date.UTC(2000, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Reads the sign-up form. The checkbox sends "on" when ticked. */
export function formDataToJoin(formData: FormData): JoinInput {
  return {
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    birthDay: String(formData.get("birthDay") ?? ""),
    birthMonth: String(formData.get("birthMonth") ?? ""),
    consent: formData.get("consent") === "on",
  };
}
