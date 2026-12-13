import { FlaskConical, Wallet } from "lucide-react";
import { getTranslations } from "next-intl/server";

/**
 * "Add to Apple Wallet" / "Add to Google Wallet". Plain links: the server
 * answers with the card file (Apple) or sends the customer to Google.
 */
export async function WalletButtons({
  slug,
  appleTest,
  googleTest,
}: {
  slug: string;
  appleTest: boolean;
  googleTest: boolean;
}) {
  const t = await getTranslations("MyCard");

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={`/api/wallet/apple/${slug}`}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-black px-5 text-base font-semibold text-white shadow-soft ring-1 ring-white/20 transition hover:ring-gold/50 active:scale-[0.98]"
          data-testid="add-apple-wallet"
        >
          <Wallet className="size-5" aria-hidden />
          {t("addToAppleWallet")}
        </a>
        <a
          href={`/api/wallet/google/${slug}`}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-white bg-white px-5 text-base font-semibold text-black shadow-soft transition hover:brightness-95 active:scale-[0.98]"
          data-testid="add-google-wallet"
        >
          <Wallet className="size-5" aria-hidden />
          {t("addToGoogleWallet")}
        </a>
      </div>
      {(appleTest || googleTest) && (
        <div
          className="flex gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning"
          data-testid="wallet-test-mode"
        >
          <FlaskConical className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">{t("testModeTitle")}: </strong>
            {t("testModeText")}
          </p>
        </div>
      )}
    </div>
  );
}
