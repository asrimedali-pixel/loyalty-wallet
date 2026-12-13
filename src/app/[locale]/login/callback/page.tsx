import { AuthShell } from "@/components/auth/auth-shell";
import { LinkCallback } from "./link-callback";

/** The page the login email links to. See ./link-callback.tsx. */
export default function LoginCallbackPage() {
  return (
    <AuthShell>
      <LinkCallback />
    </AuthShell>
  );
}
