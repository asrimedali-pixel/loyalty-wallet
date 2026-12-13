import { describe, expect, it } from "vitest";

import { hasLinkCallback, readLinkCallback } from "./link-callback";

describe("readLinkCallback", () => {
  it("reads the login from a successful link", () => {
    expect(
      readLinkCallback("#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=magiclink", ""),
    ).toEqual({ kind: "session", accessToken: "abc", refreshToken: "def", recovery: false });
  });

  it("recognises the 'forgot password' link", () => {
    expect(
      readLinkCallback("#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery", ""),
    ).toEqual({ kind: "session", accessToken: "abc", refreshToken: "def", recovery: true });
  });

  it("reports an expired or already used link", () => {
    expect(
      readLinkCallback(
        "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
        "",
      ),
    ).toEqual({ kind: "error", code: "otp_expired" });
  });

  it("also understands errors after the question mark", () => {
    expect(readLinkCallback("", "?error=server_error&error_description=x")).toEqual({
      kind: "error",
      code: "server_error",
    });
  });

  it("does not accept half a login", () => {
    expect(readLinkCallback("#access_token=abc", "")).toEqual({ kind: "empty" });
  });

  it("handles an empty address", () => {
    expect(readLinkCallback("", "")).toEqual({ kind: "empty" });
  });
});

describe("hasLinkCallback", () => {
  it("spots a login result or error", () => {
    expect(hasLinkCallback("#access_token=abc&refresh_token=def")).toBe(true);
    expect(hasLinkCallback("#error=access_denied&error_code=otp_expired")).toBe(true);
  });

  it("ignores normal page anchors", () => {
    expect(hasLinkCallback("#features")).toBe(false);
    expect(hasLinkCallback("")).toBe(false);
  });
});
