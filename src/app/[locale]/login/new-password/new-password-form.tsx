"use client";

import { KeyRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { AuthAlert, AuthField, fieldProps, type AuthErrorKey } from "@/components/auth/auth-fields";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPathname } from "@/i18n/navigation";
import { passwordAuthErrorKey } from "@/lib/auth/errors";
import { createClient } from "@/lib/supabase/client";
import {
  firstErrorPerField,
  newPasswordSchema,
  PASSWORD_MIN_LENGTH,
  type AuthFieldErrors,
} from "@/lib/validation/auth";

/** Saves the new password, then opens the dashboard. */
export function NewPasswordForm({ email }: { email: string }) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<"password" | "confirmPassword">>({});
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
    setError(null);
    if (!parsed.success) {
      setFieldErrors(firstErrorPerField(parsed.error));
      return;
    }
    setFieldErrors({});
    setPending(true);
    const { error: saveError } = await createClient().auth.updateUser({ password: parsed.data.password });
    if (saveError) {
      setPending(false);
      setError(passwordAuthErrorKey(saveError));
      return;
    }
    window.location.assign(getPathname({ href: "/dashboard", locale }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  return (
    <Card className="glass border-white/10" data-testid="new-password-form">
      <CardHeader>
        <span className="mb-2 grid size-12 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold-light">
          <KeyRound className="size-6" aria-hidden />
        </span>
        <CardTitle className="text-2xl" data-testid="login-title">
          {t("newPasswordTitle")}
        </CardTitle>
        <CardDescription className="text-base">{t("newPasswordSubtitle", { email })}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {/* Lets the phone's password manager save the new password with the right email. */}
          <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
          <AuthField
            id="new-password"
            label={t("newPasswordLabel")}
            hint={t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
            error={fieldErrors.password}
          >
            <PasswordInput
              {...fieldProps("new-password", fieldErrors.password, true)}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoFocus
              required
            />
          </AuthField>
          <AuthField id="confirm-password" label={t("confirmPasswordLabel")} error={fieldErrors.confirmPassword}>
            <PasswordInput
              {...fieldProps("confirm-password", fieldErrors.confirmPassword)}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </AuthField>

          {error && <AuthAlert>{t(`errors.${error}`)}</AuthAlert>}

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? t("saving") : t("savePassword")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
