import { describe, expect, it } from "vitest";

import { daysBetween, localDay, merchantAccess } from "./access";

const merchant = { status: "active" as const, paid_until: "2026-12-20", timezone: "Africa/Casablanca" };

describe("merchantAccess", () => {
  it("is open until the paid-until day, included", () => {
    expect(merchantAccess(merchant, new Date("2026-12-10T10:00:00Z"))).toMatchObject({
      active: true,
      reason: "ok",
      daysLeft: 10,
      endingSoon: false,
    });
    expect(merchantAccess(merchant, new Date("2026-12-20T20:00:00Z"))).toMatchObject({
      active: true,
      daysLeft: 0,
      endingSoon: true,
    });
  });

  it("is blocked the day after", () => {
    expect(merchantAccess(merchant, new Date("2026-12-21T09:00:00Z"))).toMatchObject({
      active: false,
      reason: "expired",
      daysLeft: -1,
      endingSoon: false,
    });
  });

  it("uses the business's own day, not the server's", () => {
    // 23:30 UTC on the 20th is already the 21st in a UTC+1 timezone.
    const lagos = { ...merchant, timezone: "Africa/Lagos" };
    expect(merchantAccess(lagos, new Date("2026-12-20T23:30:00Z")).reason).toBe("expired");
    expect(merchantAccess({ ...merchant, timezone: "UTC" }, new Date("2026-12-20T23:30:00Z")).reason).toBe("ok");
  });

  it("a suspended business is blocked even when paid", () => {
    expect(merchantAccess({ ...merchant, status: "suspended" }, new Date("2026-12-10T10:00:00Z"))).toMatchObject({
      active: false,
      reason: "suspended",
    });
  });
});

describe("date helpers", () => {
  it("counts days and formats local days", () => {
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
    expect(daysBetween("2026-03-01", "2026-02-28")).toBe(-1);
    expect(localDay("Africa/Casablanca", new Date("2026-12-10T12:00:00Z"))).toBe("2026-12-10");
  });
});
