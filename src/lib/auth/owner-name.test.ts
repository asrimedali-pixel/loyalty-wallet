import { describe, expect, it } from "vitest";

import { ownerNameFrom } from "./owner-name";

describe("ownerNameFrom", () => {
  it("reads the name typed at sign-up, or Google's", () => {
    expect(ownerNameFrom({ full_name: " Yasmine Alaoui " })).toBe("Yasmine Alaoui");
    expect(ownerNameFrom({ name: "Karim B.", email_verified: true })).toBe("Karim B.");
    expect(ownerNameFrom({ full_name: "  ", name: "ياسمين" })).toBe("ياسمين");
  });

  it("is empty when there is no name", () => {
    expect(ownerNameFrom(undefined)).toBe("");
    expect(ownerNameFrom({})).toBe("");
    expect(ownerNameFrom({ full_name: 42 })).toBe("");
  });

  it("never returns a very long text", () => {
    expect(ownerNameFrom({ full_name: "x".repeat(500) })).toHaveLength(80);
  });
});
