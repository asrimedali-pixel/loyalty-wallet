import { describe, expect, it } from "vitest";

import {
  birthdaySchema,
  campaignTitle,
  hourLabel,
  offerNowSchema,
  scheduleOfferSchema,
  SEND_HOURS,
  slowDaySchema,
} from "./campaign";
import { toFieldErrors } from "./merchant";

describe("campaign forms", () => {
  it("message: 1 to 150 characters, trimmed", () => {
    expect(offerNowSchema.parse({ message: "  -20% l'youm  " })).toEqual({ message: "-20% l'youm" });
    expect(toFieldErrors(offerNowSchema.safeParse({ message: "   " }).error!)).toEqual({ message: "messageRequired" });
    expect(toFieldErrors(offerNowSchema.safeParse({ message: "a".repeat(151) }).error!)).toEqual({
      message: "messageTooLong",
    });
    expect(offerNowSchema.safeParse({ message: "ع".repeat(150) }).success).toBe(true);
  });

  it("hours: 08:00 to 22:00 only", () => {
    expect(SEND_HOURS[0]).toBe(8);
    expect(SEND_HOURS.at(-1)).toBe(22);
    expect(hourLabel(8)).toBe("08:00");
    expect(birthdaySchema.safeParse({ message: "Hi", hour: 7, active: true }).success).toBe(false);
    expect(birthdaySchema.safeParse({ message: "Hi", hour: 23, active: true }).success).toBe(false);
    expect(birthdaySchema.parse({ message: "Hi", hour: "22", active: true }).hour).toBe(22);
  });

  it("planned offer: a real calendar day", () => {
    expect(scheduleOfferSchema.safeParse({ message: "Hi", date: "2026-12-24", hour: 10 }).success).toBe(true);
    for (const date of ["", "24/12/2026", "2026-02-30", "2026-13-01"]) {
      expect(toFieldErrors(scheduleOfferSchema.safeParse({ message: "Hi", date, hour: 10 }).error!)).toEqual({
        date: "dateRequired",
      });
    }
  });

  it("slow days: at least one weekday, each once, in order", () => {
    expect(slowDaySchema.parse({ message: "Hi", hour: 15, weekdays: [5, 2, 2] })).toEqual({
      message: "Hi",
      hour: 15,
      weekdays: [2, 5],
      active: true,
    });
    expect(toFieldErrors(slowDaySchema.safeParse({ message: "Hi", hour: 15, weekdays: [] }).error!)).toEqual({
      weekdays: "weekdaysRequired",
    });
    expect(slowDaySchema.safeParse({ message: "Hi", hour: 15, weekdays: [0] }).success).toBe(false);
    expect(slowDaySchema.safeParse({ message: "Hi", hour: 15, weekdays: [8] }).success).toBe(false);
  });

  it("title: the start of the message, on one line", () => {
    expect(campaignTitle("  Promo\n-20%   today ")).toBe("Promo -20% today");
    expect(campaignTitle("x".repeat(100))).toHaveLength(60);
  });
});
