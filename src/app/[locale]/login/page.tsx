import { Suspense } from "react";

import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SiteHeader } from "@/components/layout/site-header";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 pt-6 pb-16 md:pt-16">
        {/* The form reads ?error= from the address, which is only known at request time. */}
        <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-card/70" />}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
