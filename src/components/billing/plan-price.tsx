import { useFormatter, useTranslations } from "next-intl";

import { discountPercent, pricePerMonth, pricing, type PlanId } from "@/config/pricing";
import { cn } from "@/lib/utils";

/**
 * An offer's price, from src/config/pricing.ts: "150 DH / month", or for the
 * yearly offer "1 800 DH (crossed out) -50%", "900 DH / year", "= 75 DH / month".
 * Used on the home page and in the onboarding.
 */
export function PlanPrice({ id, size = "lg", gold = false }: { id: PlanId; size?: "lg" | "md"; gold?: boolean }) {
  const t = useTranslations("Plans");
  const format = useFormatter();
  const plan = pricing.plans[id];
  const discount = discountPercent(plan);
  const price = (amount: number) => t("price", { amount: format.number(amount) });

  return (
    <div className="space-y-1.5">
      {plan.fullPrice && discount !== null && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            <span className="sr-only">{t("was")} </span>
            <s className="decoration-gold/70 decoration-2">{price(plan.fullPrice)}</s>
          </span>
          <span
            className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success"
            dir="ltr"
            data-testid={`discount-${id}`}
          >
            {t("discount", { percent: discount })}
          </span>
        </p>
      )}
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span
          className={cn(
            "font-heading font-bold",
            size === "lg" ? "text-5xl" : "text-3xl",
            gold && "text-gold-gradient",
          )}
          data-testid={`price-${id}`}
        >
          {price(plan.price)}
        </span>
        <span className="text-muted-foreground">{plan.months === 12 ? t("perYear") : t("perMonth")}</span>
      </p>
      {plan.months > 1 && (
        <p className="text-sm font-semibold text-gold-light" data-testid={`per-month-${id}`}>
          {t("equivalent", { amount: format.number(pricePerMonth(plan)) })}
        </p>
      )}
    </div>
  );
}
