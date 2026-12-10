import { describe, expect, it } from "vitest";

import { parseCardQuery, serialFromQr } from "./card-query";

const serial = "0a1b2c3d4e5f60718293a4b5c6d7e8f9";

describe("parseCardQuery", () => {
  it("recognises the code inside the QR", () => {
    expect(parseCardQuery(serial)).toEqual({ kind: "serial", serial });
    expect(parseCardQuery(` ${serial.toUpperCase()} `)).toEqual({ kind: "serial", serial });
  });

  it("recognises the card number printed under the QR", () => {
    expect(parseCardQuery("0A1B-2C3D")).toEqual({ kind: "cardNumber", cardNumber: "0a1b2c3d" });
    expect(parseCardQuery("0a1b 2c3d")).toEqual({ kind: "cardNumber", cardNumber: "0a1b2c3d" });
    expect(parseCardQuery("12345678")).toEqual({ kind: "cardNumber", cardNumber: "12345678" });
  });

  it("recognises a phone number, written any usual way", () => {
    const phone = { kind: "phone", phone: "+212612345678" };
    expect(parseCardQuery("06 12 34 56 78")).toEqual(phone);
    expect(parseCardQuery("0612-345678")).toEqual(phone);
    expect(parseCardQuery("+212 6 12 34 56 78")).toEqual(phone);
    expect(parseCardQuery("٠٦١٢٣٤٥٦٧٨")).toEqual(phone);
  });

  it("returns null for anything else", () => {
    for (const input of ["", "abc", "0A1B-2C3", "hello@cafe.ma", "0312345678", `${serial}0`]) {
      expect(parseCardQuery(input), input).toBeNull();
    }
  });
});

describe("serialFromQr", () => {
  it("accepts only our 32-character code", () => {
    expect(serialFromQr(serial)).toBe(serial);
    expect(serialFromQr(` ${serial.toUpperCase()}\n`)).toBe(serial);
    expect(serialFromQr("https://example.com")).toBeNull();
    expect(serialFromQr("0A1B-2C3D")).toBeNull();
  });
});
