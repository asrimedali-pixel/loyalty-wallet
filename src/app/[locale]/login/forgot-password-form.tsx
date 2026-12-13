"use client";

import { KeyRound, MailCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthAlert, AuthField, fieldProps, type AuthErrorKey } from "@/components/auth/auth-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getPathname } from "@/i18n/navigation";
import { passwordAuthErrorKey } from "@/lib/auth/errors";
import { sendPasswordResetEmail } from "@/lib/supabase/login-email";
import { emailOnlySchema, firstErrorPerField } from "@/lib/validation/auth";
import { BackToPassword, RESEND_SECONDS, ResendControls, useCountdown } from "./resend-controls";

/**
 * "Forgot password?": Supabase emails a link. The link logs the person in
 * (./callback), which then opens the "new password" page (./new-password).
 * Also how someone who used to log in with the email link (the admin, the
 * first businesses) creates a password.
 */
export function ForgotPasswordForm({
  email,
  onEmailChange,
  onBack,
}: {
  email: string;
  onEmailChange: (email: string) => void;
  onBack: () => void;
}) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [step, setStep] = useState<"email" | "sent">("email");
  const [pending, setPending] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [secondsLeft, startCountdown] = useCountdown();

  async function send(isResend = false) {
    const parsed = emailOnlySchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(firstErrorPerField<"email">(parsed.error).email);
      return;
    }
    setEmailError(undefined);
    setError(null);
    setPending(true);
    const callbackUrl = window.location.origin + getPathname({ href: "/login/callback", locale });
    const { error: sendError } = await sendPasswordResetEmail(parsed.data.email, callbackUrl);
    setPending(false);
    if (sendError) {
      setError(passwordAuthErrorKey(sendError));
      return;
    }
    onEmailChange(parsed.data.email);
    setStep("sent");
    startCountdown(RESEND_SECONDS);
    if (isResend) toast.success(t("linkResent"));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  const sent = step === "sent";
  const HeaderIcon = sent ? MailCheck : KeyRound;

  return (
    <Card className="glass border-white/10" data-testid="forgot-password-form">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <HeaderIcon className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl" data-testid="login-title">
          {sent ? t("linkSentTitle") : t("forgotTitle")}
        </CardTitle>
        <CardDescription className="text-base">
          {sent ? t("resetSentSubtitle", { email }) : t("forgotSubtitle")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {!sent && (
            <AuthField id="reset-email" label={t("emailLabel")} error={emailError}>
              <Input
                {...fieldProps("reset-email", emailError)}
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                placeholder={t("emailPlaceholder")}
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                autoFocus
                required
              />
            </AuthField>
          )}

          {sent && (
            <p className="rounded-xl border border-gold/20 bg-gold/[0.07] px-4 py-3 text-sm text-gold-light" data-testid="reset-sent-note">
              {t("resetSentNote")}
            </p>
          )}

          {error && <AuthAlert>{t(`errors.${error}`)}</AuthAlert>}

          {!sent ? (
            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending ? t("sending") : t("sendResetLink")}
            </Button>
          ) : (
            <ResendControls
              secondsLeft={secondsLeft}
              resendLabel={t("resendLink")}
              pending={pending}
              onResend={() => void send(true)}
              onChangeEmail={() => setStep("email")}
            />
          )}
        </form>
        <BackToPassword onClick={onBack} />
      </CardContent>
    </Card>
  );
}
