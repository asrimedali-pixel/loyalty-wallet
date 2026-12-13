"use client";

import {
  Coffee,
  Croissant,
  Scissors,
  Shirt,
  Sparkles,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { MERCHANT_CATEGORIES, type MerchantCategory } from "@/lib/validation/merchant";

const ICONS: Record<MerchantCategory, LucideIcon> = {
  beauty_salon: Sparkles,
  barbershop: Scissors,
  cafe: Coffee,
  restaurant: UtensilsCrossed,
  bakery: Croissant,
  clothing: Shirt,
  other: Store,
};

/** Big tappable chips instead of a dropdown: easier with a thumb. */
export function CategoryPicker({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: MerchantCategory | "";
  onChange: (value: MerchantCategory) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("Categories");

  return (
    <div id={id} role="radiogroup" aria-invalid={invalid || undefined} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {MERCHANT_CATEGORIES.map((category) => {
        const Icon = ICONS[category];
        const selected = value === category;
        return (
          <button
            key={category}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(category)}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-xl border bg-background/40 px-3 py-3 text-start text-sm font-medium transition-all",
              selected
                ? "border-brand bg-secondary text-secondary-foreground ring-2 ring-brand/30"
                : "hover:border-brand/40",
              invalid && !selected && "border-destructive/50",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{t(category)}</span>
          </button>
        );
      })}
    </div>
  );
}
