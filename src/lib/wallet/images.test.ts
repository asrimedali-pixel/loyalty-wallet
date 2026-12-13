import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { brandIconSvg, defaultIconPng, stampLayout, stampStripSvg } from "./images";

describe("stamp strip", () => {
  it("uses 1 row up to 7 stamps, then 2 rows", () => {
    expect(stampLayout(5)).toEqual({ rows: 1, columns: 5 });
    expect(stampLayout(7)).toEqual({ rows: 1, columns: 7 });
    expect(stampLayout(10)).toEqual({ rows: 2, columns: 5 });
    expect(stampLayout(9)).toEqual({ rows: 2, columns: 5 });
    expect(stampLayout(20)).toEqual({ rows: 2, columns: 10 });
  });

  it("draws one circle per stamp, a check mark per collected stamp and the gift last", () => {
    const svg = stampStripSvg({ total: 8, filled: 3, brandColor: "#0F766E", width: 375, height: 123 });
    expect(svg.match(/<circle/g)).toHaveLength(8);
    expect(svg.match(/<polyline/g)).toHaveLength(3);
    expect(svg.match(/<rect/g)).toHaveLength(1 + 2); // background + the gift's box and lid
  });

  it("a full card has no gift outline: every stamp is checked", () => {
    const svg = stampStripSvg({ total: 6, filled: 9, brandColor: "#0F766E", width: 375, height: 123 });
    expect(svg.match(/<polyline/g)).toHaveLength(6);
    expect(svg.match(/<rect/g)).toHaveLength(1);
  });

  it("never draws user text (no fonts needed on the server)", () => {
    expect(stampStripSvg({ total: 10, filled: 2, brandColor: "#000000", width: 10, height: 10 })).not.toContain("<text");
    expect(brandIconSvg("#DB2777", 87)).not.toContain("<text");
  });
});

describe("default card icon (business without a logo)", () => {
  it("is the Yamouri icon from public/brand, at the asked size", async () => {
    const png = await defaultIconPng("#DB2777", 87);
    expect(await sharp(png).metadata()).toMatchObject({ format: "png", width: 87, height: 87 });
    // The Yamouri icon is dark navy, unlike the pink stamp icon it replaces.
    const { dominant } = await sharp(png).stats();
    expect(dominant.r).toBeLessThan(60);
  });
});
