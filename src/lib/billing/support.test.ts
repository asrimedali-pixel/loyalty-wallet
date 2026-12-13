import { describe, expect, it } from "vitest";

import { supportContact, whatsappWithMessage } from "./support";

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

describe("whatsappWithMessage", () => {
  it("adds the message, encoded", () => {
    expect(whatsappWithMessage("https://wa.me/212612345678", "Reçu: Café & Co (Annuel)")).toBe(
      "https://wa.me/212612345678?text=Re%C3%A7u%3A%20Caf%C3%A9%20%26%20Co%20(Annuel)",
    );
  });
});
