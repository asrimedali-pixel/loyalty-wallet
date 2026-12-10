import type { CardDesignValues } from "@/components/card-designer/types";

/** The card designer fields, packed into FormData for a server action. */
export function designToFormData(values: CardDesignValues, extra: Record<string, string | Blob> = {}) {
  const formData = new FormData();
  formData.set("name", values.name);
  formData.set("category", values.category);
  formData.set("city", values.city);
  formData.set("brandColor", values.brandColor);
  formData.set("cardTitle", values.cardTitle);
  formData.set("stampsRequired", String(values.stampsRequired));
  formData.set("rewardText", values.rewardText);
  for (const [key, value] of Object.entries(extra)) formData.set(key, value);
  return formData;
}

/** Reads the same fields back on the server (still unchecked: Zod checks them next). */
export function formDataToDesign(formData: FormData) {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return {
    name: text("name"),
    category: text("category"),
    city: text("city"),
    brandColor: text("brandColor"),
    cardTitle: text("cardTitle"),
    stampsRequired: text("stampsRequired"),
    rewardText: text("rewardText"),
  };
}

/** The uploaded logo file, if one was sent. */
export function formDataLogo(formData: FormData): File | null {
  const logo = formData.get("logo");
  return logo instanceof File && logo.size > 0 ? logo : null;
}
