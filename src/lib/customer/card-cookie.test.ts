import { describe, expect, it } from "vitest";

import { cardCookieName, decodeCardKey, encodeCardKey } from "./card-cookie";

const serial = "0123456789abcdef0123456789abcdef";
const token = "0123456789abcdef0123456789abcdef0123456789abcdef";

describe("card cookie", () => {
  it("is one cookie per business", () => {
    expect(cardCookieName("salon-yasmine")).toBe("ymr_card_salon-yasmine");
  });

  it("round-trips serial and token", () => {
    expect(decodeCardKey(encodeCardKey({ serial, token }))).toEqual({ serial, token });
  });

  it.each([
    undefined,
    "",
    serial,
    `${serial}.`,
    `${serial}.${token}.extra`,
    `${serial.toUpperCase()}.${token}`,
    `${serial}.${token.slice(1)}`,
    `${serial}.${token}'--`,
  ])("refuses %j", (value) => {
    expect(decodeCardKey(value)).toBeNull();
  });
});
