"use client";

import type { AuthError } from "@supabase/supabase-js";
import { Mail, MailCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AuthAlert } from "@/components/auth/auth-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPathname } from "@/i18n/navigation";
import { LOGIN_MODE } from "@/lib/auth/login-mode";
import { createClient } from "@/lib/supabase/client";
import { sendLoginEmail } from "@/lib/supabase/login-email";
import { BackToPassword, RESEND_SECONDS, ResendControls, useCountdown } from "./resend-controls";

const emailSchema = z.email();

type ErrorKey = "invalidEmail" | "invalidCode" | "tooManyRequests" | "generic";

function toErrorKey(error: AuthError, fallback: ErrorKey): ErrorKey {
  if (error.status === 429 || error.code?.includes("rate_limit")) return "tooManyRequests";
  if (error.code === "otp_expired" || error.code === "invalid_credentials") return "invalidCode";
  if (error.code === "email_address_invalid" || error.code === "validation_failed") {
    return "invalidEmail";
  }
  return fallback;
}

/**
 * The secondary way in ("Receive a link by email"), opened from the login page.
 * Step 1: type your email -> Supabase emails a login link.
 * Step 2: "check your email" -> tapping the link logs you in (see ./callback).
 * In "code" mode (see src/lib/auth/login-mode.ts) step 2 also asks for the
 * 6-digit code from the email. A first-time email automatically gets a new account.
 */
export function MagicLinkForm({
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
  const withCode = LOGIN_MODE === "code";

  const [step, setStep] = useState<"email" | "sent">("email");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [secondsLeft, startCountdown] = useCountdown();

  async function sendEmail(isResend = false) {
    const cleanEmail = email.trim().toLowerCase();
    if (!emailSchema.safeParse(cleanEmail).success) {
      setError("invalidEmail");
      return;
    }
    setPending(true);
    setError(null);
    const callbackUrl = window.location.origin + getPathname({ href: "/login/callback", locale });
    const { error: sendError } = await sendLoginEmail(cleanEmail, callbackUrl);
    setPending(false);
    if (sendError) {
      setError(toErrorKey(sendError, "generic"));
      return;
    }
    onEmailChange(cleanEmail);
    setStep("sent");
    startCountdown(RESEND_SECONDS);
    if (isResend) toast.success(withCode ? t("codeResent") : t("linkResent"));
  }

  async function verifyCode() {
    const token = code.replace(/\D/g, "");
    if (token.length < 6) {
      setError("invalidCode");
      return;
    }
    setPending(true);
    setError(null);
    const { error: verifyError } = await createClient().auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    if (verifyError) {
      setPending(false);
      setError(toErrorKey(verifyError, "invalidCode"));
      return;
    }
    // Full page load so the server sees the new login cookie straight away.
    // The dashboard sends brand-new accounts on to onboarding.
    window.location.assign(getPathname({ href: "/dashboard", locale }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (step === "email") void sendEmail();
    else if (withCode) void verifyCode();
  }

  function changeEmail() {
    setStep("email");
    setCode("");
    setError(null);
  }

  const title = step === "email" ? t("linkTitle") : withCode ? t("codeTitle") : t("linkSentTitle");
  const subtitle =
    step === "email"
      ? withCode
        ? t("subtitleCode")
        : t("subtitleLink")
      : withCode
        ? t("codeSubtitle", { email })
        : t("linkSentSubtitle", { email });
  const HeaderIcon = step === "sent" && !withCode ? MailCheck : Mail;

  return (
    <Card className="glass border-white/10" data-testid="magic-link-form">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <HeaderIcon className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl" data-testid="login-title">
          {title}
        </CardTitle>
        <CardDescription className="text-base">{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {step === "email" && (
            <div className="space-y-2">
              <Label htmlFor="link-email">{t("emailLabel")}</Label>
              <Input
                id="link-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                placeholder={t("emailPlaceholder")}
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                aria-invalid={error === "invalidEmail" || undefined}
                autoFocus
                required
              />
            </div>
          )}

          {step === "sent" && withCode && (
            <div className="space-y-2">
              <Label htmlFor="code">{t("codeLabel")}</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={8}
                placeholder="123456"
                className="text-center text-2xl tracking-[0.4em]"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                aria-invalid={error === "invalidCode" || undefined}
                autoFocus
                required
              />
            </div>
          )}

          {step === "sent" && !withCode && (
            <p className="rounded-xl border border-gold/20 bg-gold/[0.07] px-4 py-3 text-sm text-gold-light" data-testid="link-sent-note">
              {t("linkSentNote")}
            </p>
          )}

          {error && <AuthAlert>{t(`errors.${error}`)}</AuthAlert>}

          {step === "email" && (
            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending ? t("sending") : withCode ? t("sendCode") : t("sendLink")}
            </Button>
          )}
          {step === "sent" && withCode && (
            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending ? t("verifying") : t("verify")}
            </Button>
          )}

          {step === "email" ? (
            <p className="text-center text-sm text-muted-foreground">{t("newAccountNote")}</p>
          ) : (
            <ResendControls
              secondsLeft={secondsLeft}
              resendLabel={withCode ? t("resendCode") : t("resendLink")}
              pending={pending}
              onResend={() => void sendEmail(true)}
              onChangeEmail={changeEmail}
            />
          )}
        </form>
        <BackToPassword onClick={onBack} />
      </CardContent>
    </Card>
  );
}
