"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cancelOffer } from "./actions";
import { useCampaignErrorText } from "./message-field";

/** Cancels a planned offer before it goes out. */
export function CancelOfferButton({ campaignId }: { campaignId: string }) {
  const t = useTranslations("Campaigns");
  const errorText = useCampaignErrorText();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-destructive hover:text-destructive"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(t("planned.cancelConfirm"))) return;
        startTransition(async () => {
          const result = await cancelOffer(campaignId);
          if (result.ok) toast.success(t("planned.cancelled"));
          else toast.error(errorText(result.error));
        });
      }}
      data-testid="cancel-offer"
    >
      <X aria-hidden />
      {t("planned.cancel")}
    </Button>
  );
}
