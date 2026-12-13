"use client";

import { Lock, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { DesignerLayout } from "@/components/card-designer/designer-layout";
import { BusinessSection, LookSection, RewardSection } from "@/components/card-designer/sections";
import type { CardDesignValues, FieldErrorKeys, LogoState } from "@/components/card-designer/types";
import { Button } from "@/components/ui/button";
import { designToFormData } from "@/lib/merchant/form-data";
import { cardDesignSchema, toFieldErrors } from "@/lib/validation/merchant";
import { updateCardDesign } from "./actions";

/** Edit everything about the card on one page, with the live preview. */
export function CardEditor({
  initialValues,
  initialLogoUrl,
  slug,
  siteHost,
}: {
  initialValues: CardDesignValues;
  initialLogoUrl: string | null;
  slug: string;
  siteHost: string;
}) {
  const t = useTranslations("CardEditor");
  const tForm = useTranslations("CardForm");
  const [values, setValues] = useState(initialValues);
  const [logo, setLogo] = useState<LogoState>(
    initialLogoUrl ? { kind: "existing", url: initialLogoUrl } : { kind: "none" },
  );
  const [errors, setErrors] = useState<FieldErrorKeys>({});
  const [pending, startTransition] = useTransition();

  function update<K extends keyof CardDesignValues>(field: K, value: CardDesignValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function save() {
    const check = cardDesignSchema.safeParse(values);
    if (!check.success) {
      setErrors(toFieldErrors(check.error));
      return;
    }
    const formData = designToFormData(values);
    if (logo.kind === "new") formData.set("logo", new File([logo.blob], "logo.png", { type: "image/png" }));
    if (logo.kind === "none" && initialLogoUrl) formData.set("removeLogo", "1");

    startTransition(async () => {
      const result = await updateCardDesign(formData);
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        toast.error(t(`errors.${result.error === "notOwner" ? "notOwner" : "generic"}`));
        return;
      }
      if (result.logoFailed) toast.warning(t("errors.logoFailed"));
      else toast.success(t("saved"));
    });
  }

  const card = "space-y-6 rounded-3xl border bg-card/80 p-5 shadow-soft backdrop-blur sm:p-7";

  return (
    <DesignerLayout values={values} logo={logo}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="space-y-5"
      >
        <div className={card}>
          <BusinessSection values={values} errors={errors} onChange={update} />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{tForm("slugLabel")}</p>
            <p className="flex items-center gap-2 font-mono ltr-text">
              <Lock className="size-4 text-muted-foreground" aria-hidden />
              {siteHost}/{slug}
            </p>
            <p className="text-sm text-muted-foreground">{tForm("slugLocked")}</p>
          </div>
        </div>
        <div className={card}>
          <LookSection
            values={values}
            errors={errors}
            onChange={update}
            logo={logo}
            onLogoChange={setLogo}
            onLogoError={(key) => setErrors((current) => ({ ...current, logo: key }))}
          />
        </div>
        <div className={card}>
          <RewardSection values={values} errors={errors} onChange={update} />
        </div>

        <div className="sticky bottom-4 z-10">
          <Button type="submit" size="xl" className="w-full shadow-lg" disabled={pending}>
            <Save aria-hidden />
            {pending ? t("saving") : t("save")}
          </Button>
        </div>
      </form>
    </DesignerLayout>
  );
}
