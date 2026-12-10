import { describe, expect, it } from "vitest";

import { cardDesignSchema, onboardingSchema, toFieldErrors } from "./merchant";

const valid = {
  name: "Salon Yasmine",
  category: "beauty_salon",
  city: "Casablanca",
  brandColor: "#DB2777",
  cardTitle: "بطاقة الوفاء",
  stampsRequired: "10",
  rewardText: "براشينغ فابور",
  slug: "Salon-Yasmine",
};

function errorsFor(input: Record<string, unknown>) {
  const result = onboardingSchema.safeParse(input);
  return result.success ? {} : toFieldErrors(result.error);
}

describe("onboardingSchema", () => {
  it("accepts a complete form and cleans it up", () => {
    const result = onboardingSchema.parse({ ...valid, name: "  Salon Yasmine  " });
    expect(result.name).toBe("Salon Yasmine");
    expect(result.stampsRequired).toBe(10); // text from the form becomes a number
    expect(result.slug).toBe("salon-yasmine"); // lowercased
  });

  it("allows an empty city", () => {
    expect(onboardingSchema.parse({ ...valid, city: undefined }).city).toBe("");
  });

  it("returns a translation key per wrong field", () => {
    expect(errorsFor({ ...valid, name: "A" })).toEqual({ name: "nameTooShort" });
    expect(errorsFor({ ...valid, category: "bank" })).toEqual({ category: "categoryRequired" });
    expect(errorsFor({ ...valid, brandColor: "pink" })).toEqual({ brandColor: "invalidColor" });
    expect(errorsFor({ ...valid, rewardText: "   " })).toEqual({ rewardText: "rewardRequired" });
    expect(errorsFor({ ...valid, slug: "a b" })).toEqual({ slug: "invalidSlug" });
    expect(errorsFor({ ...valid, slug: "dashboard" })).toEqual({ slug: "reservedSlug" });
  });

  it("keeps the stamp count between 2 and 20 whole stamps", () => {
    for (const bad of ["1", "21", "5.5", "abc", ""]) {
      expect(errorsFor({ ...valid, stampsRequired: bad }), bad).toEqual({
        stampsRequired: "stampsRange",
      });
    }
    expect(errorsFor({ ...valid, stampsRequired: "2" })).toEqual({});
    expect(errorsFor({ ...valid, stampsRequired: "20" })).toEqual({});
  });
});

describe("cardDesignSchema", () => {
  it("does not need a slug (the address can't change after creation)", () => {
    expect(cardDesignSchema.safeParse({ ...valid, slug: undefined }).success).toBe(true);
  });
});
