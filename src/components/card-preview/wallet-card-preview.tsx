import { useTranslations } from "next-intl";

import { DEFAULT_CARD_COLOR, isHexColor, readableTextColor } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { QrCode } from "./qr-code";
import { StampGrid } from "./stamp-grid";

export type WalletCardPreviewProps = {
  businessName: string;
  logoUrl?: string | null;
  brandColor: string;
  cardTitle: string;
  stampsRequired: number;
  rewardText: string;
  /** How many stamps to show as already collected (demo value in the designer). */
  stampsFilled?: number;
  customerName?: string;
  /** Value inside the QR code. In Phase 2 this becomes the card's serial number. */
  qrValue?: string;
  className?: string;
};

/**
 * A look-alike of the loyalty card as it appears in Apple Wallet / Google Wallet.
 * Used in the card designer (live preview), the dashboard and the home page.
 * The real wallet passes are generated in Phase 2.
 */
export function WalletCardPreview({
  businessName,
  logoUrl,
  brandColor,
  cardTitle,
  stampsRequired,
  rewardText,
  stampsFilled,
  customerName,
  qrValue = "DEMO-CARD-0001",
  className,
}: WalletCardPreviewProps) {
  const t = useTranslations("CardPreview");
  const background = isHexColor(brandColor) ? brandColor : DEFAULT_CARD_COLOR;
  const textColor = readableTextColor(background);
  const total = Math.min(Math.max(Math.round(stampsRequired) || 2, 2), 20);
  const filled = Math.min(stampsFilled ?? Math.min(3, total - 1), total);
  const name = businessName.trim() || t("businessPlaceholder");

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[28px] p-5 shadow-2xl shadow-black/20 transition-colors duration-300",
        className,
      )}
      style={{ backgroundColor: background, color: textColor }}
      data-testid="card-preview"
    >
      {/* soft shine */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(120% 60% at 100% 0%, color-mix(in srgb, ${textColor} 14%, transparent), transparent 60%)`,
        }}
      />

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl text-lg font-bold"
            style={{ backgroundColor: `color-mix(in srgb, ${textColor} 16%, transparent)` }}
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- also shows local, not-yet-uploaded images
              <img src={logoUrl} alt="" className="size-full object-contain" />
            ) : (
              name.charAt(0).toUpperCase()
            )}
          </span>
          <span className="truncate text-lg font-bold" data-testid="card-preview-name">
            <bdi>{name}</bdi>
          </span>
        </div>
        <div className="shrink-0 text-end">
          <div className="text-[11px] font-medium uppercase opacity-75">{t("stamps")}</div>
          <div className="text-xl leading-tight font-bold ltr-text">
            {filled}/{total}
          </div>
        </div>
      </div>

      <p className="relative mt-4 mb-2 text-sm font-medium opacity-85">
        <bdi>{cardTitle.trim() || t("titlePlaceholder")}</bdi>
      </p>
      <div className="relative">
        <StampGrid total={total} filled={filled} brandColor={background} textColor={textColor} />
      </div>

      <div className="relative mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase opacity-75">{t("reward")}</div>
          {/* <bdi> keeps an Arabic reward readable on the French page (and the reverse). */}
          <div className="line-clamp-2 font-semibold break-words" data-testid="card-preview-reward">
            {t.rich("rewardRule", {
              count: total,
              reward: rewardText.trim() || t("rewardPlaceholder"),
              bdi: (chunks) => <bdi>{chunks}</bdi>,
            })}
          </div>
        </div>
        <div className="min-w-0 text-end">
          <div className="text-[11px] font-medium uppercase opacity-75">{t("customer")}</div>
          <div className="truncate font-semibold">
            <bdi>{customerName ?? t("demoCustomer")}</bdi>
          </div>
        </div>
      </div>

      <div className="relative mt-5 flex flex-col items-center gap-2">
        <div className="rounded-2xl bg-white p-2.5 shadow-sm">
          <QrCode value={qrValue} size={104} />
        </div>
        <span className="text-[11px] opacity-75">{t("scanHint")}</span>
      </div>
    </div>
  );
}
