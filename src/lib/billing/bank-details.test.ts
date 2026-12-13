import { afterEach, describe, expect, it, vi } from "vitest";

import { bankDetails, canReceiveTransfers, compact, getBankDetails } from "./bank-details";

describe("bankDetails", () => {
  it("cleans the values and groups the IBAN by 4", () => {
    expect(
      bankDetails({
        holder: "  Yamouri   SARL ",
        bank: "Banque Exemple",
        rib: "011 780 0000123456789012 34",
        iban: "ma64011780000012345678901234",
        swift: " bexamamc ",
      }),
    ).toEqual({
      holder: "Yamouri SARL",
      bank: "Banque Exemple",
      rib: "011 780 0000123456789012 34",
      iban: "MA64 0117 8000 0012 3456 7890 1234",
      swift: "BEXAMAMC",
    });
  });

  it("leaves out empty or absurd values", () => {
    const empty = bankDetails({ holder: "", rib: "   ", iban: "x".repeat(200) });
    expect(empty).toEqual({ holder: null, bank: null, rib: null, iban: null, swift: null });
    expect(canReceiveTransfers(empty)).toBe(false);
    expect(canReceiveTransfers(bankDetails({ rib: "011780000012345678901234" }))).toBe(true);
  });

  it("copies account numbers without spaces", () => {
    expect(compact("MA64 0117 8000")).toBe("MA6401178000");
  });
});

describe("getBankDetails", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads only the PAYMENT_* settings", () => {
    vi.stubEnv("PAYMENT_HOLDER", "Titulaire Test");
    vi.stubEnv("PAYMENT_BANK", "");
    vi.stubEnv("PAYMENT_RIB", "011780000012345678901234");
    vi.stubEnv("PAYMENT_IBAN", "");
    vi.stubEnv("PAYMENT_SWIFT", "");
    expect(getBankDetails()).toEqual({
      holder: "Titulaire Test",
      bank: null,
      rib: "011780000012345678901234",
      iban: null,
      swift: null,
    });
  });
});
