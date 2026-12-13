import "server-only";

import { cache } from "react";

import { ownerNameFrom } from "@/lib/auth/owner-name";
import { merchantAccess, type MerchantAccess } from "@/lib/billing/access";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/**
 * The one place that reads "who is logged in and which business is theirs".
 * Pages and server actions call these instead of querying Supabase directly.
 * `cache` makes repeated calls in the same request hit the database once.
 */

/** `name`: typed at sign-up or given by Google ("" when unknown). */
export type SessionUser = { id: string; email: string; name: string };

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    name: ownerNameFrom(claims.user_metadata),
  };
});

export type MerchantContext = {
  role: "owner" | "staff";
  merchant: Tables<"merchants">;
  program: Tables<"loyalty_programs"> | null;
  /** Can the business use its dashboard now (paid and not suspended)? */
  access: MerchantAccess;
};

/** The logged-in user's business, their role in it, and its active loyalty program. */
export const getMyMerchantContext = cache(async (): Promise<MerchantContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data: membership, error } = await supabase
    .from("merchant_users")
    .select("merchant_id, role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load membership: ${error.message}`);
  if (!membership) return null;

  const [merchantResult, programResult] = await Promise.all([
    supabase.from("merchants").select("*").eq("id", membership.merchant_id).single(),
    supabase
      .from("loyalty_programs")
      .select("*")
      .eq("merchant_id", membership.merchant_id)
      .eq("active", true)
      .maybeSingle(),
  ]);
  if (merchantResult.error) {
    throw new Error(`Could not load business: ${merchantResult.error.message}`);
  }
  if (programResult.error) {
    throw new Error(`Could not load loyalty program: ${programResult.error.message}`);
  }

  return {
    role: membership.role,
    merchant: merchantResult.data,
    program: programResult.data,
    access: merchantAccess(merchantResult.data),
  };
});

/** Is the logged-in user a super admin (listed in platform_admins)? */
export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const user = await getSessionUser();
  if (!user) return false;
  const supabase = await createClient();
  // The database only shows each admin their own row, and nothing to others.
  const { data, error } = await supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(`Could not check admin access: ${error.message}`);
  return data !== null;
});

/** How many customers signed up at this business (owners only; RLS checks it). */
export async function getCustomerCount(merchantId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("merchant_id", merchantId);
  if (error) throw new Error(`Could not count customers: ${error.message}`);
  return count ?? 0;
}

/**
 * Whether a payment was ever recorded for this business (owners only; RLS
 * checks it). Before the first payment, the business is on its free trial.
 */
export async function hasPaid(merchantId: string): Promise<boolean> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("merchant_id", merchantId);
  if (error) throw new Error(`Could not read payments: ${error.message}`);
  return (count ?? 0) > 0;
}
