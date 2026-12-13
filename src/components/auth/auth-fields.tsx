"use client";

import { useTranslations, type Messages } from "next-intl";
import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH } from "@/lib/validation/auth";

/** A message of "Auth.errors" in messages/ar.json and messages/fr.json. */
export type AuthErrorKey = keyof Messages["Auth"]["errors"];

/** The message of an error key, e.g. "passwordTooShort" (unknown keys: the general message). */
export function useAuthError() {
  const t = useTranslations("Auth");
  return (key: string) => {
    const path = `errors.${key}` as `errors.${AuthErrorKey}`;
    return t.has(path) ? t(path, { min: PASSWORD_MIN_LENGTH }) : t("errors.generic");
  };
}

/** Label, input, optional hint, and the field's error under it. */
export function AuthField({
  id,
  label,
  labelAside,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  /** Shown at the other end of the label line, e.g. "Forgot password?". */
  labelAside?: ReactNode;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const errorText = useAuthError();
  return (
    <div className="space-y-2">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {labelAside}
      </div>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" id={`${id}-error`} className="text-sm font-medium text-destructive">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}

/** Props for the input inside an AuthField: marks it wrong and links it to its message. */
export function fieldProps(id: string, error: string | undefined, hint?: boolean) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

/** The red box for a problem with the whole form (wrong password, no internet...). */
export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
      data-testid="auth-error"
    >
      {children}
    </p>
  );
}

/** ——— or ——— */
export function OrDivider() {
  const t = useTranslations("Auth");
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span aria-hidden className="h-px flex-1 bg-white/10" />
      {t("or")}
      <span aria-hidden className="h-px flex-1 bg-white/10" />
    </div>
  );
}
