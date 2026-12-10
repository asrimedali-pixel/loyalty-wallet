import type { MerchantCategory } from "@/lib/validation/merchant";

/** What the card designer form holds while the owner is typing. */
export type CardDesignValues = {
  name: string;
  category: MerchantCategory | "";
  city: string;
  brandColor: string;
  cardTitle: string;
  stampsRequired: number;
  rewardText: string;
};

/** The logo: none, the one already saved, or a new one picked but not uploaded yet. */
export type LogoState =
  | { kind: "none" }
  | { kind: "existing"; url: string }
  | { kind: "new"; blob: Blob; previewUrl: string };

export function logoPreviewUrl(logo: LogoState): string | null {
  if (logo.kind === "existing") return logo.url;
  if (logo.kind === "new") return logo.previewUrl;
  return null;
}

/** Translation keys from the "Validation" messages, per field. */
export type FieldErrorKeys = Partial<Record<keyof CardDesignValues | "slug" | "logo", string>>;
