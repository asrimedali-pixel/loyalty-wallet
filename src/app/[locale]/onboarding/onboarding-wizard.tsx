"use client";

import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { PlanPicker } from "@/components/billing/plan-picker";
import { DesignerLayout } from "@/components/card-designer/designer-layout";
import { FormField } from "@/components/card-designer/form-field";
import { BusinessSection, LookSection, RewardSection } from "@/components/card-designer/sections";
import { SlugField, useSlugAvailability } from "@/components/card-designer/slug-field";
import type { CardDesignValues, FieldErrorKeys, LogoState } from "@/components/card-designer/types";
import { Button } from "@/components/ui/button";
import { pricing, type PlanId } from "@/config/pricing";
import { getPathname } from "@/i18n/navigation";
import { DEFAULT_CARD_COLOR } from "@/lib/colors";
import { designToFormData } from "@/lib/merchant/form-data";
import { slugify } from "@/lib/validation/slug";
import { ONBOARDING_STEPS, onboardingSchema, toFieldErrors } from "@/lib/validation/merchant";
import { cn } from "@/lib/utils";
import { createMerchant } from "./actions";

const STEP_KEYS = ["business", "look", "reward", "plan"] as const;

/** initialPlan: the offer clicked on the home page, if any (the owner can change it in the last step). */
export function OnboardingWizard({ siteHost, initialPlan }: { siteHost: string; initialPlan: PlanId }) {
  const t = useTranslations("Onboarding");
  const tForm = useTranslations("CardForm");
  const tPreview = useTranslations("CardPreview");
  const tCommon = useTranslations("Common");
  const locale = useLocale();

  const [step, setStep] = useState(0);
  const [values, setValues] = useState<CardDesignValues>({
    name: "",
    category: "",
    city: "",
    brandColor: DEFAULT_CARD_COLOR,
    cardTitle: tPreview("titlePlaceholder"),
    stampsRequired: 10,
    rewardText: "",
  });
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [logo, setLogo] = useState<LogoState>({ kind: "none" });
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [errors, setErrors] = useState<FieldErrorKeys>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const slugStatus = useSlugAvailability(slug);

  function update<K extends keyof CardDesignValues>(field: K, value: CardDesignValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    // Suggest the web address from the name until the owner edits it themselves.
    if (field === "name" && !slugEdited) setSlug(slugify(String(value)));
  }

  /** Checks only the fields of the current step. Returns true if they are fine. */
  function validateStep(index: number): boolean {
    const result = onboardingSchema.safeParse({ ...values, slug });
    const allErrors = result.success ? {} : toFieldErrors(result.error);
    const stepErrors: FieldErrorKeys = {};
    for (const field of ONBOARDING_STEPS[index]) {
      if (allErrors[field]) stepErrors[field] = allErrors[field];
    }
    if (index === 0 && slugStatus === "taken") stepErrors.slug = "slugTaken";
    setErrors((current) => ({ ...current, ...stepErrors }));
    return Object.keys(stepErrors).length === 0;
  }

  function goNext() {
    if (validateStep(step)) setStep((current) => current + 1);
  }

  function submit() {
    for (let index = 0; index < STEP_KEYS.length; index++) {
      if (!validateStep(index)) {
        setStep(index);
        return;
      }
    }
    setFormError(null);
    const formData = designToFormData(values, { slug, locale });
    formData.set("plan", plan);
    if (logo.kind === "new") formData.set("logo", new File([logo.blob], "logo.png", { type: "image/png" }));

    startTransition(async () => {
      const result = await createMerchant(formData);
      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors);
          const badStep = ONBOARDING_STEPS.findIndex((fields) =>
            fields.some((field) => result.fieldErrors?.[field]),
          );
          setStep(result.fieldErrors.logo ? 1 : Math.max(badStep, 0));
        }
        if (result.error === "alreadyHasBusiness") {
          window.location.assign(getPathname({ href: "/dashboard", locale }));
          return;
        }
        if (result.error) setFormError(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("created"));
      if (result.logoFailed) toast.warning(t("errors.logoFailed"));
      window.location.assign(getPathname({ href: "/dashboard", locale }));
    });
  }

  const isLastStep = step === STEP_KEYS.length - 1;

  return (
    <DesignerLayout values={values} logo={logo}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (isLastStep) submit();
          else goNext();
        }}
        className="space-y-6"
      >
        <ol className="flex gap-2" aria-label={t("stepOf", { current: step + 1, total: STEP_KEYS.length })}>
          {STEP_KEYS.map((key, index) => (
            <li key={key} className="flex-1">
              <div
                className={cn(
                  "h-1.5 rounded-full transition-colors duration-500",
                  index <= step ? "bg-gold-gradient" : "bg-white/10",
                )}
              />
              <span
                className={cn(
                  "mt-2 block text-xs font-medium",
                  index === step ? "text-foreground" : "text-muted-foreground",
                )}
                aria-current={index === step ? "step" : undefined}
              >
                {t(`steps.${key}`)}
              </span>
            </li>
          ))}
        </ol>

        <div className="space-y-6 rounded-3xl border bg-card/80 p-5 shadow-soft backdrop-blur sm:p-7">
          {step === 0 && (
            <>
              <BusinessSection values={values} errors={errors} onChange={update} />
              <FormField id="slug" label={tForm("slugLabel")} hint={tForm("slugHelp")} error={errors.slug}>
                <SlugField
                  id="slug"
                  value={slug}
                  onChange={(value) => {
                    setSlug(value);
                    setSlugEdited(true);
                    setErrors((current) => ({ ...current, slug: undefined }));
                  }}
                  siteHost={siteHost}
                  status={slugStatus}
                  invalid={!!errors.slug}
                />
              </FormField>
            </>
          )}
          {step === 1 && (
            <LookSection
              values={values}
              errors={errors}
              onChange={update}
              logo={logo}
              onLogoChange={setLogo}
              onLogoError={(key) => setErrors((current) => ({ ...current, logo: key }))}
            />
          )}
          {step === 2 && <RewardSection values={values} errors={errors} onChange={update} />}
          {step === 3 && (
            <section className="space-y-4">
              <div>
                <h2 id="plan-title" className="text-lg font-bold">
                  {t("plan.title")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("plan.subtitle", { days: pricing.trialDays })}</p>
              </div>
              <PlanPicker value={plan} onChange={setPlan} labelledBy="plan-title" />
              <p className="text-xs text-muted-foreground">{t("plan.later")}</p>
            </section>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        )}

        <div className="flex gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(step - 1)}>
              <ArrowRight className="ltr:hidden" aria-hidden />
              <ArrowLeft className="rtl:hidden" aria-hidden />
              {tCommon("back")}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={pending}>
            {isLastStep ? (
              <>
                <Sparkles aria-hidden />
                {pending ? t("creating") : t("create")}
              </>
            ) : (
              <>
                {t("next")}
                <ArrowLeft className="ltr:hidden" aria-hidden />
                <ArrowRight className="rtl:hidden" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </form>
    </DesignerLayout>
  );
}
