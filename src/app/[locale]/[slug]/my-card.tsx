import { getTranslations } from "next-intl/server";

import { WalletCardPreview } from "@/components/card-preview/wallet-card-preview";
import { Button } from "@/components/ui/button";
import { WalletButtons } from "@/components/wallet/wallet-buttons";
import type { MyCard } from "@/lib/data/public-card";
import { cardProgress } from "@/lib/loyalty/stamps";
import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import { visibleMessage } from "@/lib/wallet/card-content";
import { getWalletSettings } from "@/lib/wallet/settings";
import { forgetCard } from "./actions";

/** The customer's own card: stamps, QR code to show at the counter, wallet buttons. */
export async function MyCardSection({ card }: { card: MyCard }) {
  const t = await getTranslations("MyCard");
  const tPass = await getTranslations("Pass");
  const settings = getWalletSettings();
  const progress = cardProgress(card.stamps, card.stamps_required);
  // The business's latest offer or message (also shown on the wallet card).
  const news = visibleMessage(card.last_message);

  return (
    <section className="space-y-6" data-testid="my-card">
      <div className="space-y-1 text-center">
        <h2 className="text-2xl font-bold">{t("title")}</h2>
        <p className="text-muted-foreground">
          {t.rich("hello", { name: card.customer_name, bdi: (chunks) => <bdi>{chunks}</bdi> })}
        </p>
      </div>

      {progress.rewardReady ? (
        <p
          className="rounded-2xl bg-secondary p-4 text-center font-semibold text-secondary-foreground"
          data-testid="reward-ready"
        >
          {t("rewardReady")}
        </p>
      ) : (
        <p className="text-center font-semibold" data-testid="card-progress">
          {tPass("progressRemaining", { count: progress.remaining })}
        </p>
      )}

      {news && (
        <div className="space-y-1 rounded-2xl border bg-card p-4 shadow-soft" data-testid="card-news">
          <p className="text-xs font-semibold text-muted-foreground">{tPass("news")}</p>
          <p className="break-words whitespace-pre-line" dir="auto">
            {news}
          </p>
        </div>
      )}

      <WalletCardPreview
        businessName={card.merchant_name}
        logoUrl={trustedLogoUrl(card.logo_url)}
        brandColor={card.brand_color}
        cardTitle={card.card_title}
        stampsRequired={card.stamps_required}
        rewardText={card.reward_text}
        stampsFilled={progress.filled}
        customerName={card.customer_name}
        qrValue={card.serial_number}
      />
      <p className="text-center text-sm text-muted-foreground">{t("showAtCounter")}</p>

      <div className="space-y-3">
        <h3 className="text-center font-bold">{t("addToWallet")}</h3>
        <WalletButtons
          slug={card.slug}
          appleTest={settings.apple.mode !== "live"}
          googleTest={settings.google.mode !== "live"}
        />
      </div>

      <form action={forgetCard.bind(null, card.slug)} className="text-center">
        <Button type="submit" variant="link" size="sm" className="text-muted-foreground" data-testid="forget-card">
          {t("notYou")}
        </Button>
      </form>
    </section>
  );
}
