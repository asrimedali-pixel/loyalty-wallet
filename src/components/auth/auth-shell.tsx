import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand/app-logo";
import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SiteHeader } from "@/components/layout/site-header";
import { cn } from "@/lib/utils";

/** Frame of the login, sign-up and "checking the link" pages: logo glow above a centered card. */
export function AuthShell({ children, below }: { children: ReactNode; below?: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <BackgroundShapes />
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 pt-8 pb-16 md:pt-14">
        <div className="rise-in relative mx-auto mb-8 w-fit">
          <div aria-hidden className="absolute -inset-6 rounded-full bg-gold/20 blur-2xl" />
          <BrandMark priority className="relative size-16 rounded-2xl" />
        </div>
        <div className="rise-in" style={{ animationDelay: "100ms" }}>
          {children}
        </div>
        {below && (
          <div className="rise-in mt-6 text-center text-sm text-muted-foreground" style={{ animationDelay: "200ms" }}>
            {below}
          </div>
        )}
      </main>
    </div>
  );
}

/** "1 Account · 2 Your card · 3 Ready": where the new owner is in the sign-up. */
export async function SignupSteps({ current }: { current: 0 | 1 | 2 }) {
  const t = await getTranslations("Auth.signupSteps");
  const steps = ["account", "card", "ready"] as const;
  return (
    <ol className="mb-6 flex items-center justify-center gap-2 text-xs font-medium" data-testid="signup-steps">
      {steps.map((step, index) => (
        <li key={step} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden className="h-px w-6 bg-white/15" />}
          <span
            className={cn(
              "flex items-center gap-1.5",
              index === current ? "text-gold-light" : index < current ? "text-foreground" : "text-muted-foreground",
            )}
            aria-current={index === current ? "step" : undefined}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full border ltr-text",
                index === current && "border-transparent bg-gold-gradient text-primary-foreground",
                index < current && "border-gold/40 text-gold",
                index > current && "border-white/15",
              )}
            >
              {index < current ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : index + 1}
            </span>
            {t(step)}
          </span>
        </li>
      ))}
    </ol>
  );
}
