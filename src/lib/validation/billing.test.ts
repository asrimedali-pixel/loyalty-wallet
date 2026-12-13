import { describe, expect, it } from "vitest";

import { adminPaymentSchema, averageTicketSchema, parseAmount, suggestPaidUntil } from "./billing";

describe("parseAmount", () => {
  it("reads the ways people type money", () => {
    expect(parseAmount("45")).toBe(45);
    expect(parseAmount(" 45,50 DH")).toBe(45.5);
    expect(parseAmount("٤٥")).toBe(45);
    expect(parseAmount("199 درهم")).toBe(199);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("12.345")).toBeNaN();
    expect(parseAmount("-3")).toBeNaN();
    expect(parseAmount("abc")).toBeNaN();
  });
});

describe("averageTicketSchema", () => {
  it("accepts a price or nothing", () => {
    expect(averageTicketSchema.parse({ averageTicket: "35,5" })).toEqual({ averageTicket: 35.5 });
    expect(averageTicketSchema.parse({ averageTicket: "" })).toEqual({ averageTicket: null });
  });

  it("refuses zero, words and huge numbers", () => {
    for (const averageTicket of ["0", "abc", "200000"]) {
      expect(averageTicketSchema.safeParse({ averageTicket }).success, averageTicket).toBe(false);
    }
  });
});

describe("adminPaymentSchema", () => {
  const valid = {
    merchantId: "7d0f6a0e-3b4e-4c55-9a43-6f1d8b2a1c11",
    requestId: "0b8f2c1e-5a4d-4e3f-8a2b-1c0d9e8f7a6b",
    amount: "150",
    paidOn: "2026-12-11",
    paidUntil: "2027-01-11",
    method: "cash",
    plan: "monthly",
    reference: "  ",
    note: " Payé au salon ",
  };

  it("accepts a normal payment and cleans the text", () => {
    expect(adminPaymentSchema.parse(valid)).toMatchObject({
      amount: 150,
      reference: undefined,
      note: "Payé au salon",
    });
  });

  it("refuses a paid-until date before the payment, online, old plan names and bad amounts", () => {
    const errors = (input: object) => adminPaymentSchema.safeParse({ ...valid, ...input }).error?.issues[0];
    expect(errors({ paidUntil: "2026-12-10" })?.message).toBe("paidUntilBeforePaidOn");
    expect(errors({ paidOn: "2026-02-30" })?.message).toBe("dateRequired");
    expect(errors({ amount: "-1" })?.message).toBe("amountInvalid");
    expect(errors({ method: "online" })).toBeDefined();
    expect(errors({ plan: "trial" })).toBeDefined();
    expect(errors({ plan: "starter" })).toBeDefined();
    expect(adminPaymentSchema.safeParse({ ...valid, plan: "yearly" }).success).toBe(true);
    expect(errors({ note: "x".repeat(301) })?.message).toBe("textTooLong");
  });
});

describe("suggestPaidUntil", () => {
  it("adds months after the current date, or after today when it has ended", () => {
    expect(suggestPaidUntil("2026-12-20", "2026-12-11")).toBe("2027-01-20");
    expect(suggestPaidUntil("2026-11-02", "2026-12-11")).toBe("2027-01-11");
    expect(suggestPaidUntil("2026-12-20", "2026-12-11", 12)).toBe("2027-12-20");
  });

  it("keeps month ends", () => {
    expect(suggestPaidUntil("2027-01-31", "2026-12-11")).toBe("2027-02-28");
    expect(suggestPaidUntil("2028-01-31", "2026-12-11")).toBe("2028-02-29");
  });
});
