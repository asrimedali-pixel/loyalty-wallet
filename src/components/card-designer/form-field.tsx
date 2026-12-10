"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

/** A label, the input itself, an optional hint and a translated error message. */
export function FormField({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  const tForm = useTranslations("CardForm");
  const tValidation = useTranslations("Validation");

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">{tForm("optional")}</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" id={`${id}-error`} className="text-sm font-medium text-destructive">
          {tValidation.has(error as never) ? tValidation(error as never) : error}
        </p>
      )}
    </div>
  );
}
