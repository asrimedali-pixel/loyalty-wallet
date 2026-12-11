import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/** The super admin's list of businesses (the database refuses anyone else). */

export type AdminMerchant = Database["public"]["Functions"]["admin_merchants"]["Returns"][number];

export async function getAdminMerchants(search: string): Promise<AdminMerchant[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_merchants", { p_search: search || null });
  if (error) throw new Error(`Could not load businesses: ${error.message}`);
  return data.map((row) => ({
    ...row,
    last_payment_amount: row.last_payment_amount === null ? null : Number(row.last_payment_amount),
  }));
}
