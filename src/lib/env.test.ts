import { describe, expect, it } from "vitest";

import { publicPageUrl, resolveSiteUrl } from "./env";

describe("resolveSiteUrl", () => {
  it("uses your own setting first", () => {
    expect(
      resolveSiteUrl({
        siteUrl: "https://yamouri.ma",
        vercelProductionHost: "loyalty-wallet.vercel.app",
        nodeEnv: "production",
      }),
    ).toBe("https://yamouri.ma");
  });

  it("uses the Vercel address when no setting is given", () => {
    expect(resolveSiteUrl({ vercelProductionHost: "loyalty-wallet.vercel.app", nodeEnv: "production" })).toBe(
      "https://loyalty-wallet.vercel.app",
    );
  });

  it("uses localhost while developing", () => {
    expect(resolveSiteUrl({ nodeEnv: "development" })).toBe("http://localhost:3000");
  });

  it("gives nothing in production without any address, so the app shows a clear error", () => {
    expect(resolveSiteUrl({ nodeEnv: "production" })).toBeUndefined();
  });
});

describe("publicPageUrl", () => {
  it("has no language prefix for Darija businesses", () => {
    expect(publicPageUrl("https://yamouri.ma", "salon-yasmine", "ar")).toBe("https://yamouri.ma/salon-yasmine");
  });

  it("adds /fr for French businesses", () => {
    expect(publicPageUrl("https://yamouri.ma", "cafe-atlas", "fr")).toBe("https://yamouri.ma/fr/cafe-atlas");
  });
});
