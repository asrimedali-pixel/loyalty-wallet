import { describe, expect, it } from "vitest";

import { chartBars, extraRevenue, pageNumber, returningRate, searchText } from "./dashboard";

describe("dashboard numbers", () => {
  it("returning rate", () => {
    expect(returningRate(0, 0)).toBeNull();
    expect(returningRate(3, 1)).toBe(33);
    expect(returningRate(4, 4)).toBe(100);
  });

  it("extra revenue = visits x average ticket", () => {
    expect(extraRevenue(120, null)).toBeNull();
    expect(extraRevenue(120, 0)).toBeNull();
    expect(extraRevenue(120, 35.5)).toBe(4260);
  });
});

describe("chartBars", () => {
  const days = Array.from({ length: 30 }, (_, index) => ({
    day: `2026-11-${String(index + 1).padStart(2, "0")}`,
    visits: index === 29 ? 10 : index === 3 ? 1 : 0,
  }));

  it("scales bars to the busiest day, and small days stay visible", () => {
    const { bars, max, total } = chartBars(days);
    expect(max).toBe(10);
    expect(total).toBe(11);
    expect(bars[29].height).toBe(100);
    expect(bars[3].height).toBe(10);
    expect(bars[0].height).toBe(0);
    expect(chartBars([{ day: "x", visits: 1 }, { day: "y", visits: 90 }]).bars[0].height).toBe(4);
  });

  it("labels a few days only", () => {
    const labelled = chartBars(days).bars.flatMap((bar, index) => (bar.labelled ? [index] : []));
    expect(labelled).toEqual([0, 7, 14, 21, 29]);
  });

  it("an empty month is flat", () => {
    expect(chartBars(days.map((day) => ({ ...day, visits: 0 }))).bars.every((bar) => bar.height === 0)).toBe(true);
  });
});

describe("list parameters", () => {
  it("reads page and search", () => {
    expect(pageNumber("3")).toBe(3);
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber("-2")).toBe(1);
    expect(pageNumber("abc")).toBe(1);
    expect(pageNumber(["2", "5"])).toBe(2);
    expect(searchText("  amina ")).toBe("amina");
    expect(searchText("x".repeat(100))).toHaveLength(80);
  });
});
