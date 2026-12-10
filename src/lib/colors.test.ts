import { describe, expect, it } from "vitest";

import {
  CARD_COLOR_PRESETS,
  contrastRatio,
  DARK_TEXT,
  isHexColor,
  LIGHT_TEXT,
  readableTextColor,
} from "./colors";

describe("isHexColor", () => {
  it("accepts #RRGGBB only", () => {
    expect(isHexColor("#0f766e")).toBe(true);
    expect(isHexColor("#0F766E")).toBe(true);
    expect(isHexColor("0F766E")).toBe(false);
    expect(isHexColor("#fff")).toBe(false);
    expect(isHexColor("red")).toBe(false);
  });
});

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for the same color", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrastRatio("#4F46E5", "#4F46E5")).toBeCloseTo(1, 5);
  });
});

describe("readableTextColor", () => {
  it("uses white text on dark colors and dark text on light colors", () => {
    expect(readableTextColor("#000000")).toBe(LIGHT_TEXT);
    expect(readableTextColor("#1D4ED8")).toBe(LIGHT_TEXT);
    expect(readableTextColor("#FFFFFF")).toBe(DARK_TEXT);
    expect(readableTextColor("#FACC15")).toBe(DARK_TEXT); // yellow
  });

  it("falls back to white text for an invalid color", () => {
    expect(readableTextColor("nope")).toBe(LIGHT_TEXT);
  });

  it("gives readable text (contrast >= 4.5) on every preset color", () => {
    for (const color of CARD_COLOR_PRESETS) {
      expect(contrastRatio(color, readableTextColor(color)), color).toBeGreaterThanOrEqual(4.5);
    }
  });
});
