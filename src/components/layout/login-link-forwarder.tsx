"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";

import { getPathname } from "@/i18n/navigation";
import { hasLinkCallback } from "@/lib/auth/link-callback";

/**
 * Safety net: if Supabase sends someone from the login email to another page
 * (e.g. the home page, when the Redirect URLs setting is missing), forward
 * them to the page that finishes the login.
 */
export function LoginLinkForwarder() {
  const locale = useLocale();

  useEffect(() => {
    const callbackPath = getPathname({ href: "/login/callback", locale });
    if (window.location.pathname !== callbackPath && hasLinkCallback(window.location.hash)) {
      window.location.replace(callbackPath + window.location.hash);
    }
  }, [locale]);

  return null;
}
