"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { WalletCardPreview } from "@/components/card-preview/wallet-card-preview";
import { logoPreviewUrl, type CardDesignValues, type LogoState } from "./types";

/**
 * Form + live card preview.
 * Phone: preview on top, form below. Computer: form beside a preview that stays in view.
 */
export function DesignerLayout({
  values,
  logo,
  children,
}: {
  values: CardDesignValues;
  logo: LogoState;
  children: ReactNode;
}) {
  const t = useTranslations("CardPreview");

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_360px] md:items-start">
      <aside className="md:sticky md:top-6 md:order-last">
        <div className="mx-auto w-full max-w-[320px] md:max-w-none">
          <WalletCardPreview
            businessName={values.name}
            logoUrl={logoPreviewUrl(logo)}
            brandColor={values.brandColor}
            cardTitle={values.cardTitle}
            stampsRequired={values.stampsRequired}
            rewardText={values.rewardText}
          />
          <p className="mt-3 text-center text-sm text-muted-foreground">{t("caption")}</p>
        </div>
      </aside>
      <div>{children}</div>
    </div>
  );
}
