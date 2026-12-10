"use client";

import { LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { getPathname } from "@/i18n/navigation";
import { readLinkCallback } from "@/lib/auth/link-callback";
import { createClient } from "@/lib/supabase/client";

/**
 * Opened by the link in the login email. Saves the login in this browser,
 * then goes to the dashboard (which sends new accounts on to onboarding).
 * If the link is expired or already used: back to the login page with a message.
 */
export function LinkCallback() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React may run this twice while developing
    started.current = true;

    const result = readLinkCallback(window.location.hash, window.location.search);
    // Wipe the login details from the address bar and browser history right away.
    // (This must happen before the Supabase connection starts, or it tries to read them itself.)
    window.history.replaceState(null, "", window.location.pathname);

    const backToLogin = () =>
      window.location.replace(getPathname({ href: { pathname: "/login", query: { error: "link" } }, locale }));

    if (result.kind !== "session") {
      backToLogin();
      return;
    }
    void createClient()
      .auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken })
      .then(({ error }) => {
        if (error) backToLogin();
        // Full page load so the server sees the new login cookie straight away.
        else window.location.replace(getPathname({ href: "/dashboard", locale }));
      });
  }, [locale]);

  return (
    <Card className="bg-card/90 backdrop-blur">
      <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
        <LoaderCircle className="size-10 animate-spin text-brand" aria-hidden />
        <p role="status" className="text-lg font-medium">
          {t("linkChecking")}
        </p>
      </CardContent>
    </Card>
  );
}
