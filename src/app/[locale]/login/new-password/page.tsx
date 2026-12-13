import { getLocale } from "next-intl/server";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/data/merchant";
import { NewPasswordForm } from "./new-password-form";

/**
 * "Choose a new password": opened by the "forgot password" email link
 * (through ../callback, which logs the person in first).
 */
export default function NewPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-card/70" />}>
        <NewPasswordGate />
      </Suspense>
    </AuthShell>
  );
}

async function NewPasswordGate() {
  const user = await getSessionUser();
  // Not logged in: the link was not used (or expired). Ask for a new one.
  if (!user) redirect({ href: { pathname: "/login", query: { error: "link" } }, locale: await getLocale() });
  return <NewPasswordForm email={user!.email} />;
}
