import "server-only";

import { generateKeyPairSync, randomBytes } from "node:crypto";

import forge from "node-forge";

import type { AppleCertificates } from "../settings";

/**
 * TEST MODE ONLY. Makes a throwaway "Apple-like" certificate pair so the app
 * can build a complete .pkpass file without a real Apple certificate.
 * iPhones will REFUSE these files (Apple did not sign them); they are only for
 * checking that everything else works. Created once per server start.
 */

export const TEST_PASS_TYPE_ID = "pass.ma.yamouri.test";
export const TEST_TEAM_ID = "TEST000000";

let cached: AppleCertificates | undefined;

export function getTestCertificates(): AppleCertificates {
  cached ??= createTestCertificates();
  return cached;
}

function newKeyPair() {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const forgeKey = forge.pki.privateKeyFromPem(privateKey) as forge.pki.rsa.PrivateKey;
  return {
    privateKey: forgeKey,
    publicKey: forge.pki.setRsaPublicKey(forgeKey.n, forgeKey.e),
  };
}

function certificate(
  subject: forge.pki.CertificateField[],
  issuer: forge.pki.CertificateField[],
  publicKey: forge.pki.PublicKey,
  signingKey: forge.pki.rsa.PrivateKey,
  isAuthority: boolean,
) {
  const cert = forge.pki.createCertificate();
  cert.publicKey = publicKey;
  cert.serialNumber = `01${randomBytes(8).toString("hex")}`;
  cert.validity.notBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
  cert.validity.notAfter = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  cert.setSubject(subject);
  cert.setIssuer(issuer);
  cert.setExtensions([{ name: "basicConstraints", cA: isAuthority }]);
  cert.sign(signingKey, forge.md.sha256.create());
  return unixLines(forge.pki.certificateToPem(cert));
}

function createTestCertificates(): AppleCertificates {
  const authority = newKeyPair();
  const signer = newKeyPair();
  const authorityName = [
    { name: "commonName", value: "Yamouri TEST Wallet Authority (not Apple)" },
    { name: "organizationName", value: "Yamouri test" },
  ];
  const signerName = [
    { name: "commonName", value: `Pass Type ID: ${TEST_PASS_TYPE_ID}` },
    { name: "organizationName", value: "Yamouri test" },
  ];
  return {
    wwdr: certificate(authorityName, authorityName, authority.publicKey, authority.privateKey, true),
    signerCert: certificate(signerName, authorityName, signer.publicKey, authority.privateKey, false),
    signerKey: unixLines(forge.pki.privateKeyToPem(signer.privateKey)),
  };
}

/** node-forge writes Windows line endings; use plain "\n" like the real files. */
function unixLines(pem: string): string {
  return pem.replace(/\r\n/g, "\n");
}
