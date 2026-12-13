import { BatteryFull, BellRing, Check, Gift, SignalHigh, Wifi } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { QrCode } from "@/components/card-preview/qr-code";
import { cn } from "@/lib/utils";

const TOTAL_STAMPS = 10;
const FILLED_STAMPS = 7;

function YIcon({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/yamouri-icon-192.png"
      alt=""
      width={192}
      height={192}
      sizes="40px"
      className={cn("rounded-lg ring-1 ring-white/10", className)}
    />
  );
}

/**
 * A phone showing a Yamouri loyalty card in the Wallet app, with a lock-screen
 * offer and a "+1 stamp" chip floating around it. Pure HTML/CSS (no image to download).
 */
export async function PhoneMockup() {
  const t = await getTranslations("Landing.mockup");

  return (
    <div className="relative mx-auto w-[17.5rem] sm:w-[19rem]" role="img" aria-label={t("label")}>
      <div aria-hidden className="absolute -inset-12 rounded-full bg-gold/15 blur-3xl" />

      <div aria-hidden className="float-slow relative">
        {/* Phone body */}
        <div className="relative rounded-[3rem] bg-gradient-to-b from-white/25 via-white/10 to-white/5 p-[3px] shadow-[0_50px_90px_-30px_rgba(0,0,0,0.95)]">
          <div className="rounded-[2.85rem] bg-black p-2">
            <div className="relative aspect-[9/17.5] overflow-hidden rounded-[2.4rem] bg-[radial-gradient(120%_60%_at_50%_0%,var(--surface-raised)_0%,var(--background)_60%)]">
              {/* Dynamic island + status bar */}
              <div className="absolute top-2.5 left-1/2 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
              <div className="flex items-center justify-between px-6 pt-3 text-[11px] font-semibold text-white" dir="ltr">
                <span>9:41</span>
                <span className="flex items-center gap-1">
                  <SignalHigh className="size-3.5" />
                  <Wifi className="size-3.5" />
                  <BatteryFull className="size-4" />
                </span>
              </div>

              {/* Wallet app */}
              <div className="px-3.5 pt-6">
                <p className="mb-3 px-1 text-2xl font-bold text-white" dir="ltr">
                  {t("wallet")}
                </p>

                {/* Other cards peeking behind */}
                <div className="relative">
                  <div className="h-9 rounded-t-2xl bg-gradient-to-r from-[#0F766E] to-[#14958a] px-3 pt-2 text-[10px] font-semibold text-white/80">
                    ●●●● 4821
                  </div>
                  <div className="-mt-3 h-9 rounded-t-2xl bg-gradient-to-r from-[#3b2a7a] to-[#5b3fb0]" />

                  {/* The Yamouri card */}
                  <div className="relative -mt-3 overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-br from-surface-raised via-card to-background p-3.5 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]">
                    <div className="pointer-events-none absolute -top-16 -end-12 size-40 rounded-full bg-gold/25 blur-2xl" />
                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <YIcon className="size-8" />
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-[13px] font-bold" dir="ltr">
                            {t("business")}
                          </p>
                          <p className="truncate text-[10px] text-gold-light/90">{t("cardTitle")}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-end leading-tight">
                        <p className="text-[9px] tracking-wide text-white/60 uppercase">{t("stamps")}</p>
                        <p className="text-base font-bold text-gold-light ltr-text">
                          {FILLED_STAMPS}/{TOTAL_STAMPS}
                        </p>
                      </div>
                    </div>

                    <div className="relative mt-3 grid grid-cols-5 gap-1.5 rounded-xl bg-white/[0.06] p-2.5">
                      {Array.from({ length: TOTAL_STAMPS }, (_, index) => {
                        const filled = index < FILLED_STAMPS;
                        const reward = index === TOTAL_STAMPS - 1;
                        return (
                          <span
                            key={index}
                            className={cn(
                              "grid aspect-square place-items-center rounded-full",
                              filled
                                ? "bg-gold-gradient text-primary-foreground shadow-[0_0_12px_-2px_var(--gold)]"
                                : reward
                                  ? "border border-gold/80 text-gold-light"
                                  : "border border-dashed border-white/30",
                            )}
                          >
                            {filled ? (
                              <Check className="size-3" strokeWidth={3.5} />
                            ) : reward ? (
                              <Gift className="size-3" />
                            ) : null}
                          </span>
                        );
                      })}
                    </div>

                    <div className="relative mt-3 flex items-end justify-between gap-2 text-[10px]">
                      <div className="min-w-0">
                        <p className="text-white/55 uppercase">{t("reward")}</p>
                        <p className="truncate font-semibold">{t("rewardText")}</p>
                      </div>
                      <div className="min-w-0 text-end">
                        <p className="text-white/55 uppercase">{t("customer")}</p>
                        <p className="truncate font-semibold">{t("customerName")}</p>
                      </div>
                    </div>

                    <div className="relative mt-3 flex justify-center">
                      <div className="rounded-xl bg-white p-1.5">
                        <QrCode value="https://yamouri.ma" size={64} />
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-center text-[10px] text-white/55">{t("rewardClose")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lock-screen offer */}
      <div
        aria-hidden
        className="rise-in glass absolute -top-16 -start-4 w-64 rounded-2xl border border-white/12 p-3 shadow-soft sm:-top-6 sm:-start-20 sm:w-60"
        style={{ animationDelay: "500ms" }}
      >
        <div className="flex items-start gap-2.5">
          <YIcon className="size-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1 font-semibold text-white" dir="ltr">
                <BellRing className="size-3 text-gold" />
                {t("notificationTitle")}
              </span>
              <span className="text-white/50">{t("now")}</span>
            </div>
            <p className="mt-0.5 text-xs leading-snug text-white/90">{t("notificationText")}</p>
          </div>
        </div>
      </div>

      {/* "+1 stamp" */}
      <div
        aria-hidden
        className="rise-in absolute -end-3 -bottom-4 flex items-center gap-1.5 rounded-full bg-gold-gradient px-3.5 py-2 text-sm font-bold text-primary-foreground shadow-gold sm:-end-12"
        style={{ animationDelay: "900ms" }}
      >
        <Check className="size-4" strokeWidth={3} />
        {t("stampAdded")}
      </div>
    </div>
  );
}
