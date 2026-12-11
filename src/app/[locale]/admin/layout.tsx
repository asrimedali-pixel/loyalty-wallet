import { BackgroundShapes } from "@/components/brand/background-shapes";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteHeader } from "@/components/layout/site-header";

/** Frame of the super admin panel. The page itself checks the access. */
export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return (
    <div className="relative">
      <BackgroundShapes />
      <SiteHeader logoHref="/admin">
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto max-w-5xl px-4 pt-2 pb-16">{children}</main>
    </div>
  );
}
