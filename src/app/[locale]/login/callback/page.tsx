import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SiteHeader } from "@/components/layout/site-header";
import { LinkCallback } from "./link-callback";

/** The page the login email links to. See ./link-callback.tsx. */
export default function LoginCallbackPage() {
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 pt-6 pb-16 md:pt-16">
        <LinkCallback />
      </main>
    </div>
  );
}
