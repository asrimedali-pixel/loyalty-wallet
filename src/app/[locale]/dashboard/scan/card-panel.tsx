"use client";

import { Gift, RotateCcw, ScanLine, TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { StampsStepper } from "@/components/card-designer/stamps-stepper";
import { StampGrid } from "@/components/card-preview/stamp-grid";
import { Button } from "@/components/ui/button";
import { cardColors } from "@/lib/colors";
import { cardProgress, MAX_STAMPS_PER_VISIT, stampsLabel } from "@/lib/loyalty/stamps";
import type { FoundCard } from "./actions";

/** One customer's card at the counter: progress, add stamps, give the reward. */
export function CardPanel({
  card,
  brandColor,
  count,
  onCountChange,
  pending,
  canUndo,
  undoCount,
  onAdd,
  onRedeem,
  onUndo,
  onNext,
}: {
  card: FoundCard;
  brandColor: string;
  count: number;
  onCountChange: (count: number) => void;
  pending: boolean;
  canUndo: boolean;
  undoCount: number;
  onAdd: () => void;
  onRedeem: () => void;
  onUndo: () => void;
  onNext: () => void;
}) {
  const t = useTranslations("Scan");
  const format = useFormatter();
  const progress = cardProgress(card.stamps, card.stampsRequired);
  const { background, foreground } = cardColors(brandColor);

  return (
    <section className="space-y-4" data-testid="card-panel">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold" data-testid="customer-name">
            <bdi>{card.customerName}</bdi>
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("phoneEnd", { digits: card.phoneEnd })} · {t("cardNumber", { number: card.cardNumber })}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("memberSince", { date: format.dateTime(new Date(card.memberSince), { day: "numeric", month: "short", year: "numeric" }) })}
          {" · "}
          {t("rewardsTaken", { count: card.rewardsRedeemed })}
        </p>
      </div>

      <div className="space-y-3 rounded-3xl p-4 shadow-sm" style={{ backgroundColor: background, color: foreground }}>
        <StampGrid total={progress.required} filled={progress.filled} brandColor={background} textColor={foreground} />
        <p className="text-center text-2xl font-bold ltr-text" dir="ltr" data-testid="card-stamps">
          {stampsLabel(progress)}
        </p>
      </div>

      {!card.businessActive && (
        <p role="alert" className="flex gap-2 rounded-2xl bg-red-50 p-3 text-sm font-medium text-red-900">
          <TriangleAlert className="size-5 shrink-0" aria-hidden />
          {t("notActive")}
        </p>
      )}

      {progress.rewardReady && (
        <div className="space-y-3 rounded-3xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950" data-testid="reward-box">
          <p className="flex items-center gap-2 font-bold">
            <Gift className="size-6 shrink-0" aria-hidden />
            {t("rewardReady", { count: progress.rewardsAvailable, reward: card.rewardText })}
          </p>
          <Button
            type="button"
            size="lg"
            className="w-full bg-amber-500 text-amber-950 hover:bg-amber-400"
            disabled={pending || !card.businessActive}
            onClick={onRedeem}
            data-testid="give-reward"
          >
            <Gift aria-hidden />
            {t("giveReward")}
          </Button>
        </div>
      )}

      <div className="space-y-3 rounded-3xl border bg-card p-4 shadow-sm">
        <p className="text-sm font-semibold">{t("howMany")}</p>
        <StampsStepper id="visit-stamps" value={count} onChange={onCountChange} min={1} max={MAX_STAMPS_PER_VISIT} />
        <Button
          type="button"
          size="xl"
          className="w-full"
          disabled={pending || !card.businessActive}
          onClick={onAdd}
          data-testid="add-stamps"
        >
          {t("addStamps", { count })}
        </Button>
        {canUndo && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={pending}
            onClick={onUndo}
            data-testid="undo-visit"
          >
            <RotateCcw aria-hidden />
            {t("undo", { count: undoCount })}
          </Button>
        )}
      </div>

      <Button type="button" variant="secondary" size="lg" className="w-full" onClick={onNext} data-testid="next-customer">
        <ScanLine aria-hidden />
        {t("nextCustomer")}
      </Button>
    </section>
  );
}
