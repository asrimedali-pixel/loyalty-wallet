import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { pricing } from "@/config/pricing";
import { Link } from "@/i18n/navigation";
import { LoginPanel } from "./login-panel";

export default async function LoginPage() {
  const t = await getTranslations("Auth");
  return (
    <AuthShell
      below={
        <>
          {t("newHere")}{" "}
          <Link href="/signup" className="font-semibold text-gold-light underline-offset-4 hover:underline">
            {t("signupLink", { days: pricing.trialDays })}
          </Link>
        </>
      }
    >
      {/* The form reads ?error= from the address, which is only known at request time. */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-card/70" />}>
        <LoginPanel />
      </Suspense>
    </AuthShell>
  );
}
