import { Check, Gift } from "lucide-react";

/**
 * The row(s) of stamp circles. Filled ones get a check mark; the last circle
 * shows a gift. Up to 6 per row, spread evenly (10 stamps = 2 rows of 5).
 */
export function StampGrid({
  total,
  filled,
  brandColor,
  textColor,
}: {
  total: number;
  filled: number;
  brandColor: string;
  textColor: string;
}) {
  const rows = Math.ceil(total / 6);
  const columns = Math.ceil(total / rows);

  return (
    <div
      className="grid gap-2.5 rounded-2xl p-3.5"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        backgroundColor: `color-mix(in srgb, ${textColor} 12%, transparent)`,
      }}
    >
      {Array.from({ length: total }, (_, index) => {
        const isFilled = index < filled;
        const isReward = index === total - 1;
        return (
          <span
            key={index}
            className="mx-auto grid aspect-square w-full max-w-11 place-items-center rounded-full border-2"
            style={
              isFilled
                ? { backgroundColor: textColor, borderColor: textColor, color: brandColor }
                : {
                    borderColor: `color-mix(in srgb, ${textColor} ${isReward ? 80 : 45}%, transparent)`,
                    borderStyle: isReward ? "solid" : "dashed",
                    color: textColor,
                  }
            }
          >
            {isFilled ? (
              <Check className="size-[55%]" strokeWidth={3} aria-hidden />
            ) : isReward ? (
              <Gift className="size-[55%]" aria-hidden />
            ) : null}
          </span>
        );
      })}
    </div>
  );
}
