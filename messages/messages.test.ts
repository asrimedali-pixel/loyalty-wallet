import { describe, expect, it } from "vitest";

import ar from "./ar.json";
import fr from "./fr.json";

/** Lists every key path, e.g. "Auth.errors.invalidCode". */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

function valueAt(messages: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messages);
}

describe("translation files", () => {
  it("Darija and French have exactly the same keys", () => {
    expect(keyPaths(fr).sort()).toEqual(keyPaths(ar).sort());
  });

  it("no translation is empty", () => {
    for (const path of keyPaths(ar)) {
      expect(String(valueAt(ar, path)).trim(), `ar: ${path}`).not.toBe("");
      expect(String(valueAt(fr, path)).trim(), `fr: ${path}`).not.toBe("");
    }
  });

  it("both languages use the same {placeholders}", () => {
    // "{name}" or "{count, plural, ...}"; not the text inside plural branches.
    const placeholders = (text: string) =>
      [...text.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((match) => match[1]);
    for (const path of keyPaths(ar)) {
      const arNames = new Set(placeholders(String(valueAt(ar, path))));
      const frNames = new Set(placeholders(String(valueAt(fr, path))));
      expect([...frNames].sort(), path).toEqual([...arNames].sort());
    }
  });

  it("both languages use the same <tags>", () => {
    const tags = (text: string) => [...text.matchAll(/<(\w+)>/g)].map((match) => match[1]).sort();
    for (const path of keyPaths(ar)) {
      expect(tags(String(valueAt(fr, path))), path).toEqual(tags(String(valueAt(ar, path))));
    }
  });
});
