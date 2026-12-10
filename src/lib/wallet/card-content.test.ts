import { describe, expect, it } from "vitest";

import { shortCardNumber, walletCardContent } from "./card-content";
import { sampleCard } from "./test-fixtures";

const siteUrl = "https://yamouri.ma";

describe("walletCardContent", () => {
  it("writes the card in Darija for Darija customers", () => {
    const content = walletCardContent(sampleCard(), { siteUrl, testMode: false });
    expect(content.language).toBe("ar");
    expect(content.labels.stamps).toBe("الطوابع");
    expect(content.values.stamps).toBe("3/10");
    expect(content.values.reward).toBe("10 طوابع = Brushing بالمجان");
    expect(content.values.page).toBe("https://yamouri.ma/salon-yasmine");
    expect(content.description).toBe("بطاقة الوفاء ديال Salon Yasmine");
    expect(content.testNotice).toBeNull();
    expect(content.colors).toEqual({ background: "#DB2777", foreground: "#FFFFFF", label: "#F6C9DD" });
  });

  it("writes the card in French for French customers", () => {
    const content = walletCardContent(sampleCard({ customer_locale: "fr", stamps_required: 8 }), {
      siteUrl,
      testMode: false,
    });
    expect(content.labels.stamps).toBe("Tampons");
    expect(content.values.reward).toBe("8 tampons = Brushing بالمجان");
    expect(content.values.page).toBe("https://yamouri.ma/fr/salon-yasmine");
  });

  it("marks test cards clearly", () => {
    const content = walletCardContent(sampleCard(), { siteUrl, testMode: true });
    expect(content.description.startsWith("TEST · ")).toBe(true);
    expect(content.testNotice).toBe("بطاقة تجربة، ماشي صالحة");
  });

  it("never shows more stamps than the card holds, and says when the reward is ready", () => {
    const full = walletCardContent(sampleCard({ stamps: 12 }), { siteUrl, testMode: false });
    expect(full.values.stamps).toBe("10/10");
    expect(full.rewardReady).toBe(true);
    expect(walletCardContent(sampleCard({ stamps: 9 }), { siteUrl, testMode: false }).rewardReady).toBe(false);
  });

  it("falls back to the default color when the saved color is broken", () => {
    const content = walletCardContent(sampleCard({ brand_color: "red" }), { siteUrl, testMode: false });
    expect(content.colors.background).toBe("#0F766E");
  });

  it("shows a short card number", () => {
    expect(shortCardNumber("0a1b2c3d4e5f60718293a4b5c6d7e8f9")).toBe("0A1B-2C3D");
  });
});
