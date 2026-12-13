import { describe, expect, it } from "vitest";

import { googleEnabledIn } from "./google-login";

describe("googleEnabledIn", () => {
  it("reads whether Google is switched on in Supabase", () => {
    expect(googleEnabledIn({ external: { email: true, google: true }, mailer_autoconfirm: true })).toBe(true);
    expect(googleEnabledIn({ external: { email: true, google: false } })).toBe(false);
  });

  it("can't tell from an unexpected answer (then the button just tries)", () => {
    expect(googleEnabledIn(null)).toBeNull();
    expect(googleEnabledIn("nope")).toBeNull();
    expect(googleEnabledIn({})).toBeNull();
    expect(googleEnabledIn({ external: { email: true } })).toBeNull();
    expect(googleEnabledIn({ external: { google: "yes" } })).toBeNull();
  });
});
