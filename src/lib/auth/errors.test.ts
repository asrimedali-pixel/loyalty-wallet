import { describe, expect, it } from "vitest";

import { passwordAuthErrorKey } from "./errors";

describe("passwordAuthErrorKey", () => {
  it("explains the usual problems", () => {
    expect(passwordAuthErrorKey({ status: 400, code: "invalid_credentials" })).toBe("wrongPassword");
    expect(passwordAuthErrorKey({ status: 422, code: "user_already_exists" })).toBe("emailTaken");
    expect(passwordAuthErrorKey({ status: 422, code: "email_exists" })).toBe("emailTaken");
    expect(passwordAuthErrorKey({ status: 422, code: "weak_password" })).toBe("weakPassword");
    expect(passwordAuthErrorKey({ status: 422, code: "same_password" })).toBe("samePassword");
    expect(passwordAuthErrorKey({ status: 400, code: "email_not_confirmed" })).toBe("emailNotConfirmed");
    expect(passwordAuthErrorKey({ status: 400, code: "email_address_invalid" })).toBe("invalidEmail");
  });

  it("spots too many tries", () => {
    expect(passwordAuthErrorKey({ status: 429 })).toBe("tooManyRequests");
    expect(passwordAuthErrorKey({ status: 429, code: "over_email_send_rate_limit" })).toBe("tooManyRequests");
    expect(passwordAuthErrorKey({ status: 400, code: "over_request_rate_limit" })).toBe("tooManyRequests");
  });

  it("spots a missing internet connection", () => {
    expect(passwordAuthErrorKey({ name: "AuthRetryableFetchError", status: 0 })).toBe("network");
    expect(passwordAuthErrorKey({ name: "AuthRetryableFetchError", status: 503 })).toBe("network");
  });

  it("falls back to a general message", () => {
    expect(passwordAuthErrorKey({ status: 500, code: "unexpected_failure" })).toBe("generic");
    expect(passwordAuthErrorKey({})).toBe("generic");
  });
});
