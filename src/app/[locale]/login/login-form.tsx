"use client";

import type { AuthError } from "@supabase/supabase-js";
import { ArrowLeft, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPathname } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

const RESEND_SECONDS = 60;
const emailSchema = z.email();

type ErrorKey = "invalidEmail" | "invalidCode" | "tooManyRequests" | "linkInvalid" | "generic";

function toErrorKey(error: AuthError, fallback: ErrorKey): ErrorKey {
  if (error.status === 429 || error.code?.includes("rate_limit")) return "tooManyRequests";
  if (error.code === "otp_expired" || error.code === "invalid_credentials") return "invalidCode";
  if (error.code === "email_address_invalid" || error.code === "validation_failed") {
    return "invalidEmail";
  }
  return fallback;
}

/**
 * Two steps: (1) type your email -> Supabase emails a code,
 * (2) type the code -> you're logged in and sent to the dashboard.
 * A first-time email automatically gets a new account.
 */
export function LoginForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const searchParams = useSearchParams();

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(
    searchParams.get("error") === "link" ? "linkInvalid" : null,
  );
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function sendCode(isResend = false) {
    const cleanEmail = email.trim().toLowerCase();
    if (!emailSchema.safeParse(cleanEmail).success) {
      setError("invalidEmail");
      return;
    }
    setPending(true);
    setError(null);
    const { error: sendError } = await createClient().auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: true },
    });
    setPending(false);
    if (sendError) {
      setError(toErrorKey(sendError, "generic"));
      return;
    }
    setEmail(cleanEmail);
    setStep("code");
    setSecondsLeft(RESEND_SECONDS);
    if (isResend) toast.success(t("codeResent"));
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
    if (step === "email") void sendCode();
    else void verifyCode();
  }

  return (
    <Card className="bg-card/90 backdrop-blur">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          <Mail className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl">{step === "email" ? t("title") : t("codeTitle")}</CardTitle>
        <CardDescription className="text-base">
          {step === "email" ? t("subtitle") : t("codeSubtitle", { email })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {step === "email" ? (
            <div className="space-y-2">
              <Label htmlFor="email">{t("emailLabel")}</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                placeholder={t("emailPlaceholder")}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={error === "invalidEmail" || undefined}
                autoFocus
                required
              />
            </div>
          ) : (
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

          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {step === "email"
              ? pending
                ? t("sending")
                : t("sendCode")
              : pending
                ? t("verifying")
                : t("verify")}
          </Button>

          {step === "email" ? (
            <p className="text-center text-sm text-muted-foreground">{t("newAccountNote")}</p>
          ) : (
            <div className="flex flex-col items-center gap-2 text-sm">
              {secondsLeft > 0 ? (
                <p className="text-muted-foreground">{t("resendIn", { seconds: secondsLeft })}</p>
              ) : (
                <Button
                  type="button"
                  variant="link"
                  onClick={() => void sendCode(true)}
                  disabled={pending}
                >
                  {t("resend")}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setError(null);
                }}
              >
                <ArrowLeft className="rtl:-scale-x-100" aria-hidden />
                {t("changeEmail")}
              </Button>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
