import type { WalletCardContent } from "../card-content";

/**
 * The "pass.json" inside an Apple Wallet card (.pkpass file), as Apple
 * describes it: https://developer.apple.com/documentation/walletpasses/pass
 * Built from the shared card content so it matches the Google card.
 */

/** "#0F766E" -> "rgb(15, 118, 110)" (the color format Apple wants). */
export function appleColor(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

type Field = {
  key: string;
  label: string;
  value: string;
  changeMessage?: string;
  dataDetectorTypes?: string[];
};

export function applePassJson(content: WalletCardContent, ids: { passTypeId: string; teamId: string }) {
  const { labels, values, colors } = content;

  const backFields: Field[] = [];
  if (content.testNotice) backFields.push({ key: "test", label: "TEST", value: content.testNotice });
  backFields.push({ key: "how", label: labels.howItWorks, value: values.howItWorks });
  backFields.push({ key: "rewards", label: labels.rewardsReceived, value: values.rewardsReceived });
  if (values.city) backFields.push({ key: "city", label: labels.city, value: values.city });
  if (values.phone) {
    backFields.push({
      key: "phone",
      label: labels.phone,
      value: values.phone,
      dataDetectorTypes: ["PKDataDetectorTypePhoneNumber"],
    });
  }
  backFields.push({
    key: "page",
    label: labels.page,
    value: values.page,
    dataDetectorTypes: ["PKDataDetectorTypeLink"],
  });
  backFields.push({ key: "number", label: labels.cardNumber, value: content.cardNumber });

  const auxiliaryFields: Field[] = values.news
    ? [{ key: "news", label: labels.news, value: values.news, changeMessage: "%@" }]
    : [];

  return {
    formatVersion: 1,
    passTypeIdentifier: ids.passTypeId,
    teamIdentifier: ids.teamId,
    serialNumber: content.serial,
    organizationName: content.businessName,
    description: content.description,
    logoText: content.businessName,
    backgroundColor: appleColor(colors.background),
    foregroundColor: appleColor(colors.foreground),
    labelColor: appleColor(colors.label),
    sharingProhibited: true,
    storeCard: {
      headerFields: [
        {
          key: "stamps",
          label: labels.stamps,
          value: values.stamps,
          changeMessage: `${labels.stamps}: %@`,
        },
      ],
      secondaryFields: [
        { key: "reward", label: labels.reward, value: values.reward },
        { key: "customer", label: labels.customer, value: values.customer },
      ],
      auxiliaryFields,
      backFields,
    },
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: content.serial,
        messageEncoding: "iso-8859-1",
        altText: content.cardNumber,
      },
    ],
  };
}
