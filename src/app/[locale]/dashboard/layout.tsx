import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeader } from "@/components/layout/site-header";

/** Frame shared by all owner pages. The pages themselves check the login. */
export default function DashboardLayout({ children }: LayoutProps<"/[locale]/dashboard">) {
  return (
    <div className="relative">
      <div className="print:hidden">
        <BackgroundShapes />
        <SiteHeader logoHref="/dashboard">
          <SignOutButton />
        </SiteHeader>
      </div>
      <main className="mx-auto max-w-5xl px-4 pt-2 pb-16 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
