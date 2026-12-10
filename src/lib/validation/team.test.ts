import { describe, expect, it } from "vitest";

import { staffInviteSchema } from "./team";

describe("staffInviteSchema", () => {
  it("cleans the email and keeps an optional name", () => {
    expect(staffInviteSchema.parse({ email: "  Youssef@Cafe.MA ", displayName: " Youssef " })).toEqual({
      email: "youssef@cafe.ma",
      displayName: "Youssef",
    });
    expect(staffInviteSchema.parse({ email: "a@b.ma", displayName: "  " })).toEqual({
      email: "a@b.ma",
      displayName: null,
    });
    expect(staffInviteSchema.parse({ email: "a@b.ma" }).displayName).toBeNull();
  });

  it("refuses things that are not an email, and too-long names", () => {
    for (const email of ["", "youssef", "youssef@cafe", "you ssef@cafe.ma", `${"a".repeat(250)}@b.ma`]) {
      const result = staffInviteSchema.safeParse({ email });
      expect(result.success, email).toBe(false);
      expect(result.error?.issues[0].message).toBe("invalidEmail");
    }
    const longName = staffInviteSchema.safeParse({ email: "a@b.ma", displayName: "x".repeat(61) });
    expect(longName.error?.issues[0].message).toBe("staffNameTooLong");
  });
});
