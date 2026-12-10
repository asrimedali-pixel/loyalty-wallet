import { describe, expect, it } from "vitest";

import { resolveSiteUrl } from "./env";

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
