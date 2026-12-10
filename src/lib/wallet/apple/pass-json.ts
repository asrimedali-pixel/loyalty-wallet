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

/**
 * Where iPhones ask for updates (Apple's "web service"), and the card's secret
 * that proves who they are. Only on live cards: Apple requires https.
 */
export type AppleWebService = { url: string; authenticationToken: string };

export function applePassJson(
  content: WalletCardContent,
  ids: { passTypeId: string; teamId: string },
  webService?: AppleWebService,
) {
  const { labels, values, colors } = content;

  const backFields: Field[] = [];
  if (content.testNotice) backFields.push({ key: "test", label: "TEST", value: content.testNotice });
  // The whole latest message (the front of the card may cut a long one short).
  if (values.newsText) backFields.push({ key: "newsText", label: labels.news, value: values.newsText });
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

  // "%@" = the new value. When it changes, the iPhone shows it as a
  // notification ("2 more stamps until your reward", "Your reward is ready!",
  // or a new offer from the business).
  const auxiliaryFields: Field[] = [
    { key: "progress", label: labels.progress, value: values.progress, changeMessage: "%@" },
  ];
  if (values.news) auxiliaryFields.push({ key: "news", label: labels.news, value: values.news, changeMessage: "%@" });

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
    ...(webService && {
      webServiceURL: webService.url,
      authenticationToken: webService.authenticationToken,
    }),
    storeCard: {
      headerFields: [{ key: "stamps", label: labels.stamps, value: values.stamps }],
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
