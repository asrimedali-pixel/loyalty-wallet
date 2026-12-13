"use client";

import { LogIn, Mail } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { AuthAlert, AuthField, fieldProps, OrDivider, type AuthErrorKey } from "@/components/auth/auth-fields";
import { GoogleButton } from "@/components/auth/google-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getPathname } from "@/i18n/navigation";
import { passwordAuthErrorKey } from "@/lib/auth/errors";
import { createClient } from "@/lib/supabase/client";
import { firstErrorPerField, loginSchema, type AuthFieldErrors } from "@/lib/validation/auth";

/**
 * The main way in: email + password. Below it, "Continue with Google", and a
 * small "Receive a link by email" for those who prefer the email link.
 * After login the dashboard sends each person where they belong (their
 * business, the scan screen for staff, the admin panel, or the onboarding).
 */
export function PasswordLoginForm({
  email,
  onEmailChange,
  initialError,
  onForgotPassword,
  onUseLink,
}: {
  email: string;
  onEmailChange: (email: string) => void;
  /** A problem reported by the address, e.g. an expired email link. */
  initialError: AuthErrorKey | null;
  onForgotPassword: () => void;
  onUseLink: () => void;
}) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<"email" | "password">>({});
  const [error, setError] = useState<AuthErrorKey | null>(initialError);
  const [pending, setPending] = useState(false);
  const dashboardPath = getPathname({ href: "/dashboard", locale });

  async function logIn() {
    const parsed = loginSchema.safeParse({ email, password });
    setError(null);
    if (!parsed.success) {
      setFieldErrors(firstErrorPerField(parsed.error));
      return;
    }
    setFieldErrors({});
    setPending(true);
    const { error: loginError } = await createClient().auth.signInWithPassword(parsed.data);
    if (loginError) {
      setPending(false);
      setError(passwordAuthErrorKey(loginError));
      return;
    }
    // Full page load so the server sees the new login cookie straight away.
    window.location.assign(dashboardPath);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void logIn();
  }

  return (
    <Card className="glass border-white/10" data-testid="password-login-form">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <LogIn className="size-6 rtl:-scale-x-100" aria-hidden />
        </span>
        <CardTitle className="text-2xl" data-testid="login-title">
          {t("title")}
        </CardTitle>
        <CardDescription className="text-base">{t("subtitlePassword")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <AuthField id="email" label={t("emailLabel")} error={fieldErrors.email}>
            <Input
              {...fieldProps("email", fieldErrors.email)}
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
          <AuthField
            id="password"
            label={t("passwordLabel")}
            error={fieldErrors.password}
            labelAside={
              <button
                type="button"
                onClick={onForgotPassword}
                className="cursor-pointer text-sm font-medium text-gold underline-offset-4 hover:underline"
                data-testid="forgot-password"
              >
                {t("forgotPassword")}
              </button>
            }
          >
            <PasswordInput
              {...fieldProps("password", fieldErrors.password)}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </AuthField>

          {error && <AuthAlert>{t(`errors.${error}`)}</AuthAlert>}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? t("loggingIn") : t("logIn")}
          </Button>
        </form>

        <OrDivider />
        <GoogleButton nextPath={dashboardPath} onError={setError} />

        <div className="text-center">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="font-normal text-muted-foreground hover:text-foreground"
            onClick={onUseLink}
            data-testid="use-email-link"
          >
            <Mail aria-hidden />
            {t("useLink")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
