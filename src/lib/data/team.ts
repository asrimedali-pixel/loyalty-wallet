import "server-only";

import { createClient } from "@/lib/supabase/server";

export type TeamMember = {
  userId: string;
  role: "owner" | "staff";
  displayName: string | null;
  email: string;
  joinedAt: string;
  isMe: boolean;
};

export type PendingInvite = { id: string; email: string; displayName: string | null; createdAt: string };

/** The owner's team: people who joined, and invitations still waiting (owners only). */
export async function getTeam(merchantId: string): Promise<{ members: TeamMember[]; invites: PendingInvite[] }> {
  const supabase = await createClient();
  const [members, invites] = await Promise.all([
    supabase.rpc("team_members"),
    supabase
      .from("staff_invites")
      .select("id, email, display_name, created_at")
      .eq("merchant_id", merchantId)
      .order("created_at"),
  ]);
  if (members.error) throw new Error(`Could not load the team: ${members.error.message}`);
  if (invites.error) throw new Error(`Could not load invitations: ${invites.error.message}`);

  return {
    members: members.data.map((row) => ({
      userId: row.user_id,
      role: row.role,
      displayName: row.display_name,
      email: row.email,
      joinedAt: row.joined_at,
      isMe: row.is_me,
    })),
    invites: invites.data.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at,
    })),
  };
}
