import { generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "vitest";

import { getTestCertificates } from "./apple/test-certificates";
import { decodePem, parseServiceAccount, readAppleSettings, readGoogleSettings } from "./settings";

const certs = getTestCertificates();
const base64 = (text: string) => Buffer.from(text).toString("base64");

const fullApple = {
  APPLE_PASS_TYPE_ID: "pass.ma.yamouri.loyalty",
  APPLE_TEAM_ID: "AB12CD34EF",
  APPLE_PASS_CERT: certs.signerCert,
  APPLE_PASS_KEY: base64(certs.signerKey),
  APPLE_WWDR_CERT: certs.wwdr.replace(/\n/g, "\\n"),
};

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
const serviceAccountJson = JSON.stringify({
  type: "service_account",
  client_email: "wallet@yamouri.iam.gserviceaccount.com",
  private_key: privateKey,
});

describe("decodePem", () => {
  it("accepts PEM, PEM with \\n written out, and base64 of PEM", () => {
    expect(decodePem(certs.wwdr)).toBe(certs.wwdr);
    expect(decodePem(certs.wwdr.replace(/\n/g, "\\n"))).toBe(certs.wwdr);
    expect(decodePem(base64(certs.wwdr))).toBe(certs.wwdr);
    expect(decodePem(certs.wwdr.replace(/\n/g, "\r\n"))).toBe(certs.wwdr);
  });

  it("drops the extra lines openssl prints before the PEM block", () => {
    const withBagAttributes = `Bag Attributes\n    localKeyID: 01 02\nsubject=/UID=pass.ma.x\n${certs.signerCert}`;
    expect(decodePem(withBagAttributes)).toBe(certs.signerCert);
  });

  it("refuses text that is not PEM", () => {
    expect(decodePem("hello")).toBeNull();
    expect(decodePem("not base64 !!!")).toBeNull();
  });
});

describe("Apple settings", () => {
  it("is test mode with no problems when nothing is set", () => {
    expect(readAppleSettings({})).toEqual({ mode: "test", problems: [] });
  });

  it("is live when everything is set", () => {
    const settings = readAppleSettings({ ...fullApple, APPLE_PASS_KEY_PASSPHRASE: "secret" });
    expect(settings.mode).toBe("live");
    if (settings.mode !== "live") return;
    expect(settings.passTypeId).toBe("pass.ma.yamouri.loyalty");
    expect(settings.certificates.signerKey).toBe(certs.signerKey);
    expect(settings.certificates.signerKeyPassphrase).toBe("secret");
  });

  it("stays in test mode and lists what is missing or wrong", () => {
    const settings = readAppleSettings({ ...fullApple, APPLE_WWDR_CERT: "", APPLE_TEAM_ID: "abc" });
    expect(settings).toEqual({
      mode: "test",
      problems: [
        "APPLE_WWDR_CERT is missing",
        "APPLE_TEAM_ID must be 10 letters/digits (Apple Developer → Membership)",
      ],
    });
  });

  it("reports an unreadable certificate", () => {
    const settings = readAppleSettings({ ...fullApple, APPLE_PASS_CERT: "garbage!!" });
    expect(settings).toMatchObject({ mode: "test", problems: ["APPLE_PASS_CERT is not a readable PEM file (or its base64)"] });
  });
});

describe("Google settings", () => {
  it("is test mode when nothing is set", () => {
    expect(readGoogleSettings({})).toEqual({ mode: "test", problems: [] });
  });

  it("is live with the issuer id and the service account (JSON or base64)", () => {
    for (const account of [serviceAccountJson, base64(serviceAccountJson)]) {
      const settings = readGoogleSettings({
        GOOGLE_WALLET_ISSUER_ID: "3388000000012345678",
        GOOGLE_WALLET_SERVICE_ACCOUNT: account,
      });
      expect(settings).toMatchObject({
        mode: "live",
        issuerId: "3388000000012345678",
        serviceAccount: { clientEmail: "wallet@yamouri.iam.gserviceaccount.com" },
      });
    }
  });

  it("lists problems when the settings are incomplete or wrong", () => {
    expect(readGoogleSettings({ GOOGLE_WALLET_ISSUER_ID: "3388000000012345678" })).toEqual({
      mode: "test",
      problems: ["GOOGLE_WALLET_SERVICE_ACCOUNT is missing"],
    });
    const wrong = readGoogleSettings({ GOOGLE_WALLET_ISSUER_ID: "my-issuer", GOOGLE_WALLET_SERVICE_ACCOUNT: "{oops" });
    expect(wrong.mode === "test" && wrong.problems).toHaveLength(2);
  });

  it("refuses a JSON file without a private key", () => {
    expect(parseServiceAccount(JSON.stringify({ client_email: "a@b.c" }))).toBeNull();
  });
});
