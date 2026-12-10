import { describe, expect, it } from "vitest";
import { z } from "zod";

import { newRequestId } from "./request-id";

describe("newRequestId", () => {
  it("makes valid, different ids, also without crypto.randomUUID (http pages)", () => {
    const noRandomUuid = { getRandomValues: crypto.getRandomValues.bind(crypto) } as Crypto;
    const ids = [newRequestId(), newRequestId(noRandomUuid), newRequestId(noRandomUuid)];
    for (const id of ids) expect(z.uuid().safeParse(id).success, id).toBe(true);
    expect(new Set(ids).size).toBe(3);
    expect(ids[1]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
