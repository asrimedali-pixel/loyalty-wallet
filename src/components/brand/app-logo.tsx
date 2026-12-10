import { Stamp } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** The app's name with its little stamp icon. Links to the home page. */
export function AppLogo({ className, href = "/" }: { className?: string; href?: string }) {
  const t = useTranslations("Common");
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-bold", className)}>
      <span className="grid size-9 place-items-center rounded-xl bg-brand text-brand-foreground shadow-sm">
        <Stamp className="size-5" aria-hidden />
      </span>
      <span className="text-lg">{t("appName")}</span>
    </Link>
  );
}
