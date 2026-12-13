"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { MAX_STAMPS, MIN_STAMPS } from "@/lib/validation/merchant";

/** "−  10 stamps  +" : big buttons, no typing needed. */
export function StampsStepper({
  id,
  value,
  onChange,
  min = MIN_STAMPS,
  max = MAX_STAMPS,
}: {
  id: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  const t = useTranslations("CardForm");

  return (
    <div id={id} className="flex items-center justify-between gap-3 rounded-2xl border bg-background/50 p-2">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={t("fewerStamps")}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
      >
        <Minus aria-hidden />
      </Button>
      <output aria-live="polite" className="text-lg font-bold" data-testid="stamps-value">
        {t("stampsValue", { count: value })}
      </output>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={t("moreStamps")}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  );
}
