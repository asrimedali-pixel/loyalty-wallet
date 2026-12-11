import { describe, expect, it } from "vitest";

import { supportContact } from "./support";

describe("supportContact", () => {
  it("builds a WhatsApp link from a Moroccan number", () => {
    expect(supportContact({ whatsapp: "06 12 34 56 78", email: " hello@yamouri.ma " })).toEqual({
      whatsappUrl: "https://wa.me/212612345678",
      phone: "+212612345678",
      email: "hello@yamouri.ma",
    });
  });

  it("ignores missing or wrong values", () => {
    expect(supportContact({})).toEqual({ whatsappUrl: null, phone: null, email: null });
    expect(supportContact({ whatsapp: "abc", email: "not-an-email" })).toEqual({
      whatsappUrl: null,
      phone: null,
      email: null,
    });
  });
});
