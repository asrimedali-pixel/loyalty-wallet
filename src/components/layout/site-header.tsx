import type { ReactNode } from "react";

import { AppLogo } from "@/components/brand/app-logo";
import { LanguageSwitcher } from "./language-switcher";

/** Top bar: logo on one side, language switch (and optional extras) on the other. */
export function SiteHeader({ logoHref, children }: { logoHref?: string; children?: ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4">
      <AppLogo href={logoHref} />
      <div className="flex items-center gap-2">
        <LanguageSwitcher />
        {children}
      </div>
    </header>
  );
}
