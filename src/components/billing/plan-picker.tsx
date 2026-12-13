"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { discountPercent, pricing, type PlanId } from "@/config/pricing";
import { cn } from "@/lib/utils";
import { PlanPrice } from "./plan-price";

/** Onboarding: the owner picks the offer they will pay after the free trial (radio cards). */
export function PlanPicker({
  value,
  onChange,
  labelledBy,
}: {
  value: PlanId;
  onChange: (plan: PlanId) => void;
  /** Id of the title that names the choice (for screen readers). */
  labelledBy?: string;
}) {
  const t = useTranslations("Plans");

  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid gap-3 sm:grid-cols-2" data-testid="plan-picker">
      {pricing.order.map((id) => {
        const selected = value === id;
        const best = discountPercent(pricing.plans[id]) !== null;
        return (
          <label
            key={id}
            className={cn(
              "relative flex cursor-pointer flex-col gap-3 rounded-3xl border p-5 transition duration-300",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              selected ? "border-gold/70 bg-gold/[0.07] shadow-gold" : "bg-background/40 hover:border-gold/35",
            )}
            data-testid={`plan-option-${id}`}
          >
            <input
              type="radio"
              name="plan"
              value={id}
              checked={selected}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <span className="flex items-start justify-between gap-3">
              <span>
                <span className="block font-heading text-lg font-bold">{t(`${id}.name`)}</span>
                <span className="block text-sm text-muted-foreground">{t(`${id}.tagline`)}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border transition",
                  selected ? "border-transparent bg-gold-gradient text-primary-foreground" : "border-input",
                )}
              >
                {selected && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </span>
            <PlanPrice id={id} size="md" gold={best} />
            {best && (
              <span className="absolute -top-3 start-1/2 -translate-x-1/2 rounded-full bg-gold-gradient px-3 py-0.5 text-xs font-bold whitespace-nowrap text-primary-foreground shadow-gold rtl:translate-x-1/2">
                {t("best")}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
