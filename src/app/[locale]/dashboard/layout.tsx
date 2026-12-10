import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeader } from "@/components/layout/site-header";

/** Frame shared by all owner pages. The pages themselves check the login. */
export default function DashboardLayout({ children }: LayoutProps<"/[locale]/dashboard">) {
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader logoHref="/dashboard">
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto max-w-5xl px-4 pt-2 pb-16">{children}</main>
    </div>
  );
}
