"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/** Seconds to wait before an email can be sent again. */
export const RESEND_SECONDS = 60;

/** A countdown in seconds: [seconds left, start(seconds)]. */
export function useCountdown(): [number, (seconds: number) => void] {
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);
  return [secondsLeft, setSecondsLeft];
}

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

/** "← Log in with my password", at the bottom of the email-link and forgot-password forms. */
export function BackToPassword({ onClick }: { onClick: () => void }) {
  const t = useTranslations("Auth");
  return (
    <div className="border-t border-white/10 pt-4 text-center">
      <Button type="button" variant="ghost" size="sm" onClick={onClick} data-testid="back-to-password">
        <ArrowLeft className="rtl:-scale-x-100" aria-hidden />
        {t("usePassword")}
      </Button>
    </div>
  );
}
