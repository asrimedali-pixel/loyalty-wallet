import { createSecureServer, type Http2SecureServer } from "node:http2";
import type { AddressInfo } from "node:net";
import type { TLSSocket } from "node:tls";

import forge from "node-forge";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sendPassUpdates } from "./push";
import { getTestCertificates } from "./test-certificates";

/** A local stand-in for Apple's push server, with a self-signed "localhost" certificate. */
function localhostCertificate() {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 60_000);
  cert.validity.notAfter = new Date(Date.now() + 3_600_000);
  const name = [{ name: "commonName", value: "localhost" }];
  cert.setSubject(name);
  cert.setIssuer(name);
  cert.setExtensions([{ name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }, { type: 7, ip: "127.0.0.1" }] }]);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  return { cert: forge.pki.certificateToPem(cert), key: forge.pki.privateKeyToPem(keys.privateKey) };
}

type Received = { path: string; topic: string; body: string; clientCertCN: string | undefined };

describe("Apple push (APNs)", () => {
  const tls = localhostCertificate();
  const received: Received[] = [];
  let server: Http2SecureServer;
  let origin = "";

  beforeAll(async () => {
    server = createSecureServer({ ...tls, requestCert: true, rejectUnauthorized: false });
    server.on("stream", (stream, headers) => {
      let body = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk: string) => (body += chunk));
      stream.on("end", () => {
        const path = String(headers[":path"]);
        const socket = stream.session?.socket as TLSSocket | undefined;
        received.push({
          path,
          topic: String(headers["apns-topic"]),
          body,
          clientCertCN: [socket?.getPeerCertificate()?.subject?.CN].flat()[0],
        });
        const token = path.split("/").pop() ?? "";
        if (token.startsWith("dead")) {
          stream.respond({ ":status": 410 });
          stream.end(JSON.stringify({ reason: "Unregistered", timestamp: 1 }));
        } else if (token.startsWith("bad")) {
          stream.respond({ ":status": 400 });
          stream.end(JSON.stringify({ reason: "BadDeviceToken" }));
        } else if (token.startsWith("e0")) {
          stream.respond({ ":status": 500 });
          stream.end(JSON.stringify({ reason: "InternalServerError" }));
        } else {
          stream.respond({ ":status": 200 });
          stream.end();
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `https://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const options = () => ({
    passTypeId: "pass.ma.yamouri.loyalty",
    certificates: getTestCertificates(),
    origin,
    ca: tls.cert,
  });

  it("sends an empty message per device, signed in with the card certificate", async () => {
    received.length = 0;
    const report = await sendPassUpdates(["aaaa0000aaaa0000aaaa", "bbbb1111bbbb1111bbbb"], options());
    expect(report).toEqual({ sent: 2, invalidTokens: [], failed: 0 });
    expect(received.map((r) => r.path).sort()).toEqual([
      "/3/device/aaaa0000aaaa0000aaaa",
      "/3/device/bbbb1111bbbb1111bbbb",
    ]);
    for (const request of received) {
      expect(request.body).toBe("{}");
      expect(request.topic).toBe("pass.ma.yamouri.loyalty");
      expect(request.clientCertCN).toBe("Pass Type ID: pass.ma.yamouri.test");
    }
  });

  it("reports dead tokens (to remove them) and other failures separately", async () => {
    const report = await sendPassUpdates(
      ["dead0000dead0000dead", "bad00000bad00000bad0", "e0000000e0000000e000", "cccc2222cccc2222cccc"],
      options(),
    );
    expect(report.sent).toBe(1);
    expect(report.invalidTokens.sort()).toEqual(["bad00000bad00000bad0", "dead0000dead0000dead"]);
    expect(report.failed).toBe(1);
  });

  it("sends each device once and skips malformed tokens", async () => {
    received.length = 0;
    const report = await sendPassUpdates(
      ["aaaa0000aaaa0000aaaa", "aaaa0000aaaa0000aaaa", "../../etc/passwd", ""],
      options(),
    );
    expect(report).toEqual({ sent: 1, invalidTokens: [], failed: 0 });
    expect(received).toHaveLength(1);
  });

  it("does nothing without devices", async () => {
    expect(await sendPassUpdates([], options())).toEqual({ sent: 0, invalidTokens: [], failed: 0 });
  });

  it("counts pushes as failed when Apple can't be reached, without crashing", async () => {
    const report = await sendPassUpdates(["aaaa0000aaaa0000aaaa"], {
      ...options(),
      origin: "https://127.0.0.1:1",
      timeoutMs: 2000,
    });
    expect(report).toEqual({ sent: 0, invalidTokens: [], failed: 1 });
  });
});
