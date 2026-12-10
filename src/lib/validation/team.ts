import { z } from "zod";

/**
 * The owner's "add a staff member" form. Error messages are translation keys
 * from the "Validation" section of the message files.
 * The email rule matches the database's (staff_invites.email).
 */
export const STAFF_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const staffInviteSchema = z.object({
  email: z.string().trim().toLowerCase().max(254, "invalidEmail").regex(STAFF_EMAIL_PATTERN, "invalidEmail"),
  displayName: z
    .string()
    .trim()
    .max(60, "staffNameTooLong")
    .default("")
    .transform((name) => name || null),
});

export type StaffInviteInput = z.input<typeof staffInviteSchema>;
export type StaffInvite = z.output<typeof staffInviteSchema>;
