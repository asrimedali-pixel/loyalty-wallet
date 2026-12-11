import type { WalletCardContent } from "../card-content";

/**
 * Google Wallet describes a loyalty card in two parts:
 *  - the "class": one per business (name, logo, color), shared by all its customers;
 *  - the "object": one per customer card (stamps, QR code, name).
 * https://developers.google.com/wallet/retail/loyalty-cards/rest/v1/loyaltyclass
 */

const ALLOWED_ID = /[^A-Za-z0-9._-]/g;

export function googleIds(issuerId: string, merchantId: string, serial: string) {
  return {
    classId: `${issuerId}.business-${merchantId}`.replace(ALLOWED_ID, "_"),
    objectId: `${issuerId}.card-${serial}`.replace(ALLOWED_ID, "_"),
  };
}

function text(language: string, value: string) {
  return { defaultValue: { language, value } };
}

export function googleLoyaltyClass(
  content: WalletCardContent,
  options: { classId: string; logoUrl: string },
) {
  return {
    id: options.classId,
    issuerName: content.businessName,
    programName: content.cardTitle,
    programLogo: {
      sourceUri: { uri: options.logoUrl },
      contentDescription: text(content.language, content.businessName),
    },
    hexBackgroundColor: content.colors.background,
    countryCode: "MA",
    reviewStatus: "UNDER_REVIEW",
    multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
  };
}

export function googleLoyaltyObject(content: WalletCardContent, options: { classId: string; objectId: string }) {
  const { labels, values } = content;

  const textModulesData = [
    ...(content.testNotice ? [{ id: "test", header: "TEST", body: content.testNotice }] : []),
    { id: "progress", header: labels.progress, body: values.progress },
    { id: "reward", header: labels.reward, body: values.reward },
    // (Campaign messages are not a text module: they are added as Google
    //  "messages", which can notify the phone. See googleCampaignMessage.)
    { id: "how", header: labels.howItWorks, body: values.howItWorks },
    { id: "rewards", header: labels.rewardsReceived, body: values.rewardsReceived },
  ];

  const uris = [
    { id: "page", uri: values.page, description: labels.page },
    ...(values.phone ? [{ id: "phone", uri: `tel:${values.phone}`, description: labels.phone }] : []),
  ];

  return {
    id: options.objectId,
    classId: options.classId,
    state: "ACTIVE",
    accountId: content.cardNumber,
    accountName: values.customer,
    loyaltyPoints: { label: labels.stamps, balance: { string: values.stamps } },
    barcode: { type: "QR_CODE", value: content.serial, alternateText: content.cardNumber },
    hexBackgroundColor: content.colors.background,
    textModulesData,
    linksModuleData: { uris },
  };
}

/** A message on a customer's card (Google Wallet "Message"). */
export type GoogleMessage = {
  id: string;
  header: string;
  body: string;
  messageType: "TEXT" | "TEXT_AND_NOTIFY";
  displayInterval?: { start: { date: string }; end: { date: string } };
};

/** How long a campaign message stays listed on the Google card. */
export const GOOGLE_MESSAGE_DAYS = 30;

/**
 * A campaign message for a Google Wallet card. "TEXT_AND_NOTIFY" asks Google
 * to show it as a notification too. The id comes from the send, so a retry
 * doesn't add the same message twice.
 */
export function googleCampaignMessage(
  send: { sendId: string; text: string; businessName: string },
  now: Date = new Date(),
): GoogleMessage {
  const end = new Date(now.getTime() + GOOGLE_MESSAGE_DAYS * 24 * 60 * 60 * 1000);
  return {
    id: `campaign-${send.sendId}`.replace(ALLOWED_ID, "_"),
    header: send.businessName,
    body: send.text,
    messageType: "TEXT_AND_NOTIFY",
    displayInterval: { start: { date: now.toISOString() }, end: { date: end.toISOString() } },
  };
}
