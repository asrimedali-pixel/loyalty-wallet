"use client";

import { MailCheck, UserRoundPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { AuthAlert, AuthField, fieldProps, OrDivider, type AuthErrorKey } from "@/components/auth/auth-fields";
import { GoogleButton } from "@/components/auth/google-button";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { pricing } from "@/config/pricing";
import { getPathname } from "@/i18n/navigation";
import { passwordAuthErrorKey } from "@/lib/auth/errors";
import { createClient } from "@/lib/supabase/client";
import {
  firstErrorPerField,
  OWNER_NAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  signupSchema,
  type AuthFieldErrors,
} from "@/lib/validation/auth";

type Field = "name" | "email" | "password" | "confirmPassword";

/**
 * New business owner: name, email, password (twice). With "Confirm email"
 * switched off in Supabase, the account is ready at once and the owner goes
 * straight to the onboarding. The name is kept in the account ("full_name",
 * shown in Supabase → Authentication → Users) and greets the owner on the dashboard.
 */
export function SignupForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [values, setValues] = useState<Record<Field, string>>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<Field>>({});
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const onboardingPath = getPathname({ href: "/onboarding", locale });

  const set = (field: Field) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  async function signUp() {
    const parsed = signupSchema.safeParse(values);
    setError(null);
    if (!parsed.success) {
      setFieldErrors(firstErrorPerField(parsed.error));
      return;
    }
    setFieldErrors({});
    setPending(true);
    const { name, email, password } = parsed.data;
    const confirmUrl = new URL("/auth/callback", window.location.origin);
    confirmUrl.searchParams.set("next", onboardingPath);
    const { data, error: signupError } = await createClient().auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: confirmUrl.toString() },
    });
    if (signupError) {
      setPending(false);
      setError(passwordAuthErrorKey(signupError));
      return;
    }
    if (data.session) {
      // Full page load so the server sees the new login cookie straight away.
      window.location.assign(onboardingPath);
      return;
    }
    // Only if "Confirm email" is switched on in Supabase: the account waits for its link.
    setPending(false);
    setSentTo(email);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void signUp();
  }

  if (sentTo) {
    return (
      <Card className="glass border-white/10" data-testid="signup-check-email">
        <CardHeader>
          <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
            <MailCheck className="size-6" aria-hidden />
          </span>
          <CardTitle className="text-2xl">{t("linkSentTitle")}</CardTitle>
          <CardDescription className="text-base">{t("signupConfirmSubtitle", { email: sentTo })}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="glass border-white/10" data-testid="signup-form">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <UserRoundPlus className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl" data-testid="login-title">
          {t("signupTitle", { days: pricing.trialDays })}
        </CardTitle>
        <CardDescription className="text-base">{t("signupSubtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <AuthField id="name" label={t("nameLabel")} error={fieldErrors.name}>
            <Input
              {...fieldProps("name", fieldErrors.name)}
              autoComplete="name"
              maxLength={OWNER_NAME_MAX_LENGTH}
              placeholder={t("namePlaceholder")}
              value={values.name}
              onChange={set("name")}
              autoFocus
              required
            />
          </AuthField>
          <AuthField id="email" label={t("emailLabel")} error={fieldErrors.email}>
            <Input
              {...fieldProps("email", fieldErrors.email)}
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              placeholder={t("emailPlaceholder")}
              value={values.email}
              onChange={set("email")}
              required
            />
          </AuthField>
          <AuthField
            id="password"
            label={t("passwordLabel")}
            hint={t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
            error={fieldErrors.password}
          >
            <PasswordInput
              {...fieldProps("password", fieldErrors.password, true)}
              autoComplete="new-password"
              value={values.password}
              onChange={set("password")}
              required
            />
          </AuthField>
          <AuthField id="confirm-password" label={t("confirmPasswordLabel")} error={fieldErrors.confirmPassword}>
            <PasswordInput
              {...fieldProps("confirm-password", fieldErrors.confirmPassword)}
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={set("confirmPassword")}
              required
            />
          </AuthField>

          {error && <AuthAlert>{t(`errors.${error}`)}</AuthAlert>}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? t("signingUp") : t("signUp")}
          </Button>
        </form>

        <OrDivider />
        {/* The dashboard sends a new account to the onboarding (and an existing one home). */}
        <GoogleButton nextPath={getPathname({ href: "/dashboard", locale })} onError={setError} />
      </CardContent>
    </Card>
  );
}
