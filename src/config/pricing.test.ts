import { describe, expect, it } from "vitest";

import { PLANS } from "@/lib/validation/billing";
import { discountPercent, pricePerMonth, pricing, toPlanId } from "./pricing";

describe("pricing", () => {
  it("has a price for every offer, in the order shown", () => {
    expect([...pricing.order].sort()).toEqual([...PLANS].sort());
    for (const id of PLANS) expect(pricing.plans[id].price).toBeGreaterThan(0);
  });

  it("works out the price per month and the promo", () => {
    expect(pricePerMonth({ price: 900, months: 12 })).toBe(75);
    expect(pricePerMonth({ price: 150, months: 1 })).toBe(150);
    expect(discountPercent({ price: 900, months: 12, fullPrice: 1800 })).toBe(50);
    expect(discountPercent({ price: 150, months: 1 })).toBeNull();
    expect(discountPercent({ price: 900, months: 12, fullPrice: 900 })).toBeNull();
  });

  it("reads an offer from a link, falling back to the default", () => {
    expect(toPlanId("yearly")).toBe("yearly");
    expect(toPlanId("monthly")).toBe("monthly");
    for (const bad of ["pro", "toString", "", null, undefined, 3]) expect(toPlanId(bad)).toBe(pricing.defaultPlan);
  });
});
