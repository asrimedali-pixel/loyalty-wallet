"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** "Resend (in 42 s)" + "Change email", under the code box or the "check your email" message. */
export function ResendControls({
  secondsLeft,
  resendLabel,
  pending,
  onResend,
  onChangeEmail,
}: {
  secondsLeft: number;
  resendLabel: string;
  pending: boolean;
  onResend: () => void;
  onChangeEmail: () => void;
}) {
  const t = useTranslations("Auth");

  return (
    <div className="flex flex-col items-center gap-2 text-sm">
      {secondsLeft > 0 ? (
        <p className="text-muted-foreground">{t("resendIn", { seconds: secondsLeft })}</p>
      ) : (
        <Button type="button" variant="link" onClick={onResend} disabled={pending}>
          {resendLabel}
        </Button>
      )}
      <Button type="button" variant="ghost" size="sm" onClick={onChangeEmail}>
        <ArrowLeft className="rtl:-scale-x-100" aria-hidden />
        {t("changeEmail")}
      </Button>
    </div>
  );
}
