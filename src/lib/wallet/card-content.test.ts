import { describe, expect, it } from "vitest";

import { shortCardNumber, visibleMessage, walletCardContent } from "./card-content";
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

  it("never draws more stamps than the card holds, and keeps the extra ones as +N", () => {
    const full = walletCardContent(sampleCard({ stamps: 12 }), { siteUrl, testMode: false });
    expect(full.stamps).toBe(10);
    expect(full.values.stamps).toBe("10/10 +2");
    expect(full.rewardReady).toBe(true);
    expect(walletCardContent(sampleCard({ stamps: 9 }), { siteUrl, testMode: false }).rewardReady).toBe(false);
  });

  it("says how many stamps are left, or that the reward is ready (Darija)", () => {
    const progress = (stamps: number) =>
      walletCardContent(sampleCard({ stamps }), { siteUrl, testMode: false }).values.progress;
    expect(progress(0)).toBe("باقي ليك 10 طوابع على الهدية");
    expect(progress(9)).toBe("باقي ليك طابع واحد على الهدية");
    expect(progress(8)).toBe("باقي ليك جوج طوابع على الهدية");
    expect(progress(10)).toBe("الهدية ديالك واجدة! وري البطاقة فالكاسة 🎁");
    expect(progress(20)).toBe("عندك جوج هدايا واجدين 🎁");
  });

  it("says how many stamps are left, or that the reward is ready (French)", () => {
    const progress = (stamps: number) =>
      walletCardContent(sampleCard({ stamps, customer_locale: "fr" }), { siteUrl, testMode: false }).values
        .progress;
    expect(progress(9)).toBe("Plus qu'un tampon avant votre cadeau");
    expect(progress(3)).toBe("Plus que 7 tampons avant votre cadeau");
    expect(progress(11)).toBe("Votre cadeau est prêt ! Montrez la carte en caisse 🎁");
    expect(progress(30)).toBe("3 cadeaux vous attendent 🎁");
  });

  it("falls back to the default color when the saved color is broken", () => {
    const content = walletCardContent(sampleCard({ brand_color: "red" }), { siteUrl, testMode: false });
    expect(content.colors.background).toBe("#0F766E");
  });

  it("shows a short card number", () => {
    expect(shortCardNumber("0a1b2c3d4e5f60718293a4b5c6d7e8f9")).toBe("0A1B-2C3D");
  });
});

describe("visibleMessage", () => {
  it("hides the invisible mark the database adds to a repeated message", () => {
    expect(visibleMessage("Promo\u200B")).toBe("Promo");
    expect(visibleMessage("  Promo  ")).toBe("Promo");
  });

  it("no message: null", () => {
    expect(visibleMessage(null)).toBeNull();
    expect(visibleMessage(undefined)).toBeNull();
    expect(visibleMessage("\u200B ")).toBeNull();
  });
});
