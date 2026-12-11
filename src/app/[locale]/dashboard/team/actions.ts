"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getMyMerchantContext, getSessionUser } from "@/lib/data/merchant";
import { getTeam } from "@/lib/data/team";
import { createClient } from "@/lib/supabase/server";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";
import { staffInviteSchema } from "@/lib/validation/team";

export type TeamError = "yourself" | "alreadyMember" | "alreadyInvited" | "tooMany" | "notOwner" | "generic";
export type TeamResult = { ok: true } | { ok: false; fieldErrors?: FieldErrors; error?: TeamError };

const uuid = z.uuid();

/** Only the owner manages the team (the database checks it too), and only while the business is active. */
async function ownerContext() {
  const context = await getMyMerchantContext();
  return context?.role === "owner" && context.access.active ? context : null;
}

/** Adds an invitation: the person joins when they log in with this email. */
export async function inviteStaff(input: { email: string; displayName?: string }): Promise<TeamResult> {
  const parsed = staffInviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const { email, displayName } = parsed.data;

  const [context, user] = await Promise.all([ownerContext(), getSessionUser()]);
  if (!context || !user) return { ok: false, error: "notOwner" };
  if (email === user.email.toLowerCase()) return { ok: false, error: "yourself" };

  const { members } = await getTeam(context.merchant.id);
  if (members.some((member) => member.email.toLowerCase() === email)) return { ok: false, error: "alreadyMember" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff_invites")
    .insert({ merchant_id: context.merchant.id, email, display_name: displayName, invited_by: user.id });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "alreadyInvited" };
    if (error.code === "54000") return { ok: false, error: "tooMany" };
    console.error("Invite failed:", error.message);
    return { ok: false, error: "generic" };
  }
  refresh();
  return { ok: true };
}

/** Cancels an invitation that was not used yet. */
export async function cancelInvite(inviteId: string): Promise<TeamResult> {
  const context = await ownerContext();
  if (!context) return { ok: false, error: "notOwner" };
  if (!uuid.safeParse(inviteId).success) return { ok: false, error: "generic" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("staff_invites")
    .delete()
    .eq("id", inviteId)
    .eq("merchant_id", context.merchant.id);
  if (error) {
    console.error("Cancel invite failed:", error.message);
    return { ok: false, error: "generic" };
  }
  refresh();
  return { ok: true };
}

/** Removes a staff member: they can no longer scan cards for this business. */
export async function removeStaff(userId: string): Promise<TeamResult> {
  const context = await ownerContext();
  if (!context) return { ok: false, error: "notOwner" };
  if (!uuid.safeParse(userId).success) return { ok: false, error: "generic" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("merchant_users")
    .delete()
    .eq("user_id", userId)
    .eq("merchant_id", context.merchant.id)
    .eq("role", "staff");
  if (error) {
    console.error("Remove staff failed:", error.message);
    return { ok: false, error: "generic" };
  }
  refresh();
  return { ok: true };
}
