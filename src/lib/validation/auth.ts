import { z } from "zod";

/**
 * Rules for the sign-up, login and "new password" forms, checked in the
 * browser before anything is sent to Supabase. Error messages are translation
 * keys from the "Auth.errors" section of messages/ar.json and messages/fr.json.
 */

export const PASSWORD_MIN_LENGTH = 8;
/** Supabase refuses longer passwords. */
export const PASSWORD_MAX_LENGTH = 72;
export const OWNER_NAME_MAX_LENGTH = 80;

const email = z.string().trim().toLowerCase().pipe(z.email("invalidEmail").max(254, "invalidEmail"));

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, "passwordTooShort")
  .max(PASSWORD_MAX_LENGTH, "passwordTooLong");

const passwordWithConfirm = {
  password: newPassword,
  confirmPassword: z.string(),
};

function passwordsMatch(value: { password: string; confirmPassword: string }) {
  return value.password === value.confirmPassword;
}
const mismatch = { message: "passwordsDontMatch", path: ["confirmPassword"] };

export const signupSchema = z
  .object({
    name: z.string().trim().min(1, "nameRequired").max(OWNER_NAME_MAX_LENGTH, "nameTooLong"),
    email,
    ...passwordWithConfirm,
  })
  .refine(passwordsMatch, mismatch);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "passwordRequired"),
});

export const emailOnlySchema = z.object({ email });

export const newPasswordSchema = z.object(passwordWithConfirm).refine(passwordsMatch, mismatch);

export type AuthFieldErrors<Field extends string> = Partial<Record<Field, string>>;

/** The first error of each field, e.g. { password: "passwordTooShort" }. */
export function firstErrorPerField<Field extends string>(error: z.ZodError): AuthFieldErrors<Field> {
  const errors: AuthFieldErrors<Field> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as Field | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}
