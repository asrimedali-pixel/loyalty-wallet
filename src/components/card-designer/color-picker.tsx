"use client";

import { Check, Palette } from "lucide-react";
import { useTranslations } from "next-intl";

import { CARD_COLOR_PRESETS, readableTextColor } from "@/lib/colors";
import { cn } from "@/lib/utils";

/** Ready-made color dots + a "other color" button that opens the phone's color picker. */
export function ColorPicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("CardForm");
  const isCustom = !CARD_COLOR_PRESETS.some((preset) => preset.toLowerCase() === value.toLowerCase());

  return (
    <div id={id} className="flex flex-wrap gap-2.5">
      {CARD_COLOR_PRESETS.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={selected}
            onClick={() => onChange(color)}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-full shadow-sm ring-1 ring-white/15 ring-offset-2 ring-offset-card transition-transform active:scale-95",
              selected && "ring-2 ring-gold",
            )}
            style={{ backgroundColor: color, color: readableTextColor(color) }}
          >
            {selected && <Check className="size-5" strokeWidth={3} aria-hidden />}
          </button>
        );
      })}

      <label
        className={cn(
          "relative flex h-10 cursor-pointer items-center gap-2 rounded-full border border-input bg-background/40 px-3 text-sm font-medium",
          isCustom && "ring-2 ring-gold ring-offset-2 ring-offset-card",
        )}
      >
        <span
          className="size-5 rounded-full border"
          style={{ backgroundColor: value }}
          aria-hidden
        />
        <Palette className="size-4" aria-hidden />
        {t("customColor")}
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
