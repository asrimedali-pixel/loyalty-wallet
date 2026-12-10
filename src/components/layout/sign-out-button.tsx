"use client";

import { LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getPathname } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const t = useTranslations("Common");
  const locale = useLocale();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await createClient().auth.signOut();
    // Full page load so nothing from the old session stays on screen.
    window.location.assign(getPathname({ href: "/login", locale }));
  }

  return (
    <Button variant="ghost" size="sm" onClick={signOut} disabled={pending}>
      <LogOut className="rtl:-scale-x-100" aria-hidden />
      <span className="max-sm:sr-only">{t("signOut")}</span>
    </Button>
  );
}
