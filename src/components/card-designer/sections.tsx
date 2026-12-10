"use client";

import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { CategoryPicker } from "./category-picker";
import { ColorPicker } from "./color-picker";
import { FormField } from "./form-field";
import { LogoPicker } from "./logo-picker";
import { StampsStepper } from "./stamps-stepper";
import type { CardDesignValues, FieldErrorKeys, LogoState } from "./types";

type SectionProps = {
  values: CardDesignValues;
  errors: FieldErrorKeys;
  onChange: <K extends keyof CardDesignValues>(field: K, value: CardDesignValues[K]) => void;
};

/** Business name, type and city. */
export function BusinessSection({ values, errors, onChange }: SectionProps) {
  const t = useTranslations("CardForm");
  return (
    <>
      <FormField id="name" label={t("nameLabel")} error={errors.name}>
        <Input
          id="name"
          value={values.name}
          onChange={(event) => onChange("name", event.target.value)}
          placeholder={t("namePlaceholder")}
          maxLength={80}
          aria-invalid={!!errors.name || undefined}
        />
      </FormField>
      <FormField id="category" label={t("categoryLabel")} error={errors.category}>
        <CategoryPicker
          id="category"
          value={values.category}
          onChange={(category) => onChange("category", category)}
          invalid={!!errors.category}
        />
      </FormField>
      <FormField id="city" label={t("cityLabel")} optional error={errors.city}>
        <Input
          id="city"
          value={values.city}
          onChange={(event) => onChange("city", event.target.value)}
          placeholder={t("cityPlaceholder")}
          maxLength={60}
          autoComplete="address-level2"
        />
      </FormField>
    </>
  );
}

/** Logo and card color. */
export function LookSection({
  values,
  errors,
  onChange,
  logo,
  onLogoChange,
  onLogoError,
}: SectionProps & {
  logo: LogoState;
  onLogoChange: (logo: LogoState) => void;
  onLogoError: (errorKey: string | undefined) => void;
}) {
  const t = useTranslations("CardForm");
  return (
    <>
      <FormField id="logo" label={t("logoLabel")} optional hint={t("logoHelp")} error={errors.logo}>
        <LogoPicker id="logo" logo={logo} onChange={onLogoChange} onError={onLogoError} />
      </FormField>
      <FormField id="brandColor" label={t("colorLabel")} error={errors.brandColor}>
        <ColorPicker
          id="brandColor"
          value={values.brandColor}
          onChange={(color) => onChange("brandColor", color)}
        />
      </FormField>
    </>
  );
}

/** The loyalty rule: how many stamps, which gift, card name. */
export function RewardSection({ values, errors, onChange }: SectionProps) {
  const t = useTranslations("CardForm");
  return (
    <>
      <FormField id="stampsRequired" label={t("stampsLabel")} error={errors.stampsRequired}>
        <StampsStepper
          id="stampsRequired"
          value={values.stampsRequired}
          onChange={(count) => onChange("stampsRequired", count)}
        />
      </FormField>
      <FormField id="rewardText" label={t("rewardLabel")} error={errors.rewardText}>
        <Input
          id="rewardText"
          value={values.rewardText}
          onChange={(event) => onChange("rewardText", event.target.value)}
          placeholder={t("rewardPlaceholder")}
          maxLength={80}
          aria-invalid={!!errors.rewardText || undefined}
        />
      </FormField>
      <FormField id="cardTitle" label={t("cardTitleLabel")} error={errors.cardTitle}>
        <Input
          id="cardTitle"
          value={values.cardTitle}
          onChange={(event) => onChange("cardTitle", event.target.value)}
          placeholder={t("cardTitlePlaceholder")}
          maxLength={40}
          aria-invalid={!!errors.cardTitle || undefined}
        />
      </FormField>
    </>
  );
}
