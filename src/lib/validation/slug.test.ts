import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isReservedSlug, isValidSlug, RESERVED_SLUGS, slugify } from "./slug";

describe("slugify", () => {
  it("turns a French or Latin name into an address", () => {
    expect(slugify("Café Atlas")).toBe("cafe-atlas");
    expect(slugify("  Salon  Yasmine — Maârif ")).toBe("salon-yasmine-maarif");
    expect(slugify("L'Atelier 2")).toBe("latelier-2");
  });

  it("returns an empty string for Arabic-only names", () => {
    expect(slugify("صالون ياسمين")).toBe("");
  });

  it("keeps mixed names' Latin part", () => {
    expect(slugify("Salon ياسمين")).toBe("salon");
  });

  it("never ends with a dash after cutting to 40 characters", () => {
    const slug = slugify(`${"a".repeat(39)} b`);
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("isValidSlug", () => {
  it("accepts normal addresses", () => {
    expect(isValidSlug("salon-yasmine")).toBe(true);
    expect(isValidSlug("cafe2")).toBe(true);
  });

  it("refuses bad shapes", () => {
    for (const bad of ["ab", "Salon", "salon yasmine", "-salon", "salon-", "a".repeat(41), "صالون"]) {
      expect(isValidSlug(bad), bad).toBe(false);
    }
  });

  it("refuses the app's own page names", () => {
    expect(isReservedSlug("dashboard")).toBe(true);
    expect(isValidSlug("admin")).toBe(false);
    expect(isValidSlug("fr")).toBe(false);
  });
});

describe("reserved list", () => {
  it("is exactly the same as the database's list", () => {
    const sql = readFileSync(
      join(__dirname, "../../../supabase/migrations/20261210000000_initial_schema.sql"),
      "utf8",
    );
    const block = sql.match(/is_reserved_slug[\s\S]*?array\[([\s\S]*?)\]/);
    expect(block).not.toBeNull();
    const fromDatabase = [...block![1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect([...fromDatabase].sort()).toEqual([...RESERVED_SLUGS].sort());
  });
});
