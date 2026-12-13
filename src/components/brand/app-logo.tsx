import Image from "next/image";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** The "Y" mark from the Yamouri logo (public/brand/). */
export function BrandMark({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/yamouri-icon-192.png"
      alt=""
      width={192}
      height={192}
      sizes="48px"
      priority={priority}
      className={cn("size-9 rounded-xl ring-1 ring-white/10 shadow-soft", className)}
    />
  );
}

/** The app's name with its "Y" mark. Links to the home page. */
export function AppLogo({ className, href = "/" }: { className?: string; href?: string }) {
  const t = useTranslations("Common");
  return (
    <Link href={href} className={cn("group flex items-center gap-2.5", className)}>
      <BrandMark priority className="transition-transform duration-300 group-hover:scale-105" />
      <span className="font-heading text-xl font-semibold tracking-wide" lang="fr" dir="ltr">
        {t("appName")}
      </span>
    </Link>
  );
}
