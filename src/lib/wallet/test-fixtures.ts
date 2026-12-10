import type { WalletCardData } from "./card-content";

/** A sample card, as the database would return it (tests only). */
export function sampleCard(overrides: Partial<WalletCardData> = {}): WalletCardData {
  return {
    serial_number: "0a1b2c3d4e5f60718293a4b5c6d7e8f9",
    stamps: 3,
    rewards_redeemed: 1,
    last_message: null,
    updated_at: "2026-12-10T10:00:00Z",
    customer_name: "خديجة",
    customer_locale: "ar",
    merchant_id: "11111111-2222-3333-4444-555555555555",
    merchant_name: "Salon Yasmine",
    slug: "salon-yasmine",
    category: "beauty_salon",
    logo_url: null,
    brand_color: "#DB2777",
    city: "Casablanca",
    merchant_phone: "+212522123456",
    card_title: "بطاقة الوفاء",
    stamps_required: 10,
    reward_text: "Brushing بالمجان",
    ...overrides,
  };
}
