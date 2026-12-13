"use client";

import { MailCheck, UsersRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { AuthAlert, type AuthErrorKey } from "@/components/auth/auth-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPathname } from "@/i18n/navigation";
import { passwordAuthErrorKey } from "@/lib/auth/errors";
import { sendLoginEmail } from "@/lib/supabase/login-email";

/**
 * Someone the owner added to their team, who logged in with a password: a
 * password doesn't prove the email is theirs (see
 * supabase/migrations/20261216000000_staff_invite_email_proof.sql), so they
 * open the email link once. The link logs them in and they join the team.
 */
export function StaffConfirm({ email }: { email: string }) {
  const t = useTranslations("Onboarding");
  const tAuth = useTranslations("Auth");
  const locale = useLocale();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<AuthErrorKey | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    const callbackUrl = window.location.origin + getPathname({ href: "/login/callback", locale });
    const { error: sendError } = await sendLoginEmail(email, callbackUrl);
    if (sendError) {
      setState("idle");
      setError(passwordAuthErrorKey(sendError));
      return;
    }
    setState("sent");
  }

  const sent = state === "sent";
  const Icon = sent ? MailCheck : UsersRound;
  return (
    <Card className="glass mx-auto max-w-lg border-gold/25" data-testid="staff-confirm">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <Icon className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl">{sent ? tAuth("linkSentTitle") : t("staffConfirmTitle")}</CardTitle>
        <CardDescription className="text-base">
          {sent ? t("staffConfirmSent", { email }) : t("staffConfirmText", { email })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <AuthAlert>{tAuth(`errors.${error}`)}</AuthAlert>}
        {!sent && (
          <Button size="lg" className="w-full" onClick={() => void send()} disabled={state === "sending"}>
            {state === "sending" ? tAuth("sending") : tAuth("sendLink")}
          </Button>
        )}
        {sent && (
          <p className="rounded-xl border border-gold/20 bg-gold/[0.07] px-4 py-3 text-sm text-gold-light">
            {tAuth("linkSentNote")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
