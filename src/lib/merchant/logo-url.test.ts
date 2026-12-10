import { describe, expect, it } from "vitest";

import { isTrustedLogoUrl } from "./logo-url";

const supabase = "https://abcd.supabase.co";

describe("isTrustedLogoUrl", () => {
  it("accepts logos from our own storage", () => {
    expect(isTrustedLogoUrl(`${supabase}/storage/v1/object/public/logos/m-1/logo-1.png`, supabase)).toBe(true);
    expect(isTrustedLogoUrl(`${supabase}/storage/v1/object/public/logos/m-1/logo-1.png`, `${supabase}/`)).toBe(true);
  });

  it.each([
    "https://evil.example/logo.png",
    "http://169.254.169.254/latest/meta-data",
    `${supabase}/storage/v1/object/public/other-bucket/x.png`,
    `${supabase}.evil.example/storage/v1/object/public/logos/x.png`,
    `${supabase}/storage/v1/object/public/logos/../secret`,
  ])("refuses %s", (url) => {
    expect(isTrustedLogoUrl(url, supabase)).toBe(false);
  });
});
