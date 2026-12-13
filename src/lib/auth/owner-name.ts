import { OWNER_NAME_MAX_LENGTH } from "@/lib/validation/auth";

/**
 * The person's name from their account: typed at sign-up ("full_name"), or
 * given by Google ("full_name" or "name"). Empty when unknown (email link).
 */
export function ownerNameFrom(metadata: unknown): string {
  if (typeof metadata !== "object" || metadata === null) return "";
  const { full_name: fullName, name } = metadata as Record<string, unknown>;
  const value = [fullName, name].find((candidate) => typeof candidate === "string" && candidate.trim());
  return typeof value === "string" ? value.trim().slice(0, OWNER_NAME_MAX_LENGTH) : "";
}
