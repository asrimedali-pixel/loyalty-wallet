import { describe, expect, it } from "vitest";

import { loginPathFor, safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("keeps pages of this site", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/fr/onboarding")).toBe("/fr/onboarding");
  });

  it("refuses other websites and odd addresses", () => {
    for (const next of [
      null,
      undefined,
      "",
      "dashboard",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/ /evil.example",
      "javascript:alert(1)",
    ]) {
      expect(safeNextPath(next), String(next)).toBe("/dashboard");
    }
  });
});

describe("loginPathFor", () => {
  it("keeps the language", () => {
    expect(loginPathFor("/dashboard")).toBe("/login");
    expect(loginPathFor("/fr/dashboard")).toBe("/fr/login");
    expect(loginPathFor("/fr")).toBe("/fr/login");
    expect(loginPathFor("/ar/onboarding")).toBe("/ar/login");
    expect(loginPathFor("/france")).toBe("/login");
  });
});
