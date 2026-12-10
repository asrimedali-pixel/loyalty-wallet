import { describe, expect, it } from "vitest";

import { loginModeFrom } from "./login-mode";

describe("loginModeFrom", () => {
  it("uses the email link by default", () => {
    expect(loginModeFrom(undefined)).toBe("link");
    expect(loginModeFrom("")).toBe("link");
    expect(loginModeFrom("false")).toBe("link");
  });

  it("asks for the code only when switched on", () => {
    expect(loginModeFrom("true")).toBe("code");
    expect(loginModeFrom(" TRUE ")).toBe("code");
  });
});
