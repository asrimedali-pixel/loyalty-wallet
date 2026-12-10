import { describe, expect, it } from "vitest";

import { formDataToJoin, joinSchema } from "./join";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return formDataToJoin(data);
}

function errorsOf(fields: Record<string, string>) {
  const result = joinSchema.safeParse(form(fields));
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
}

const valid = { name: "  Khadija ", phone: "06 12 34 56 78", consent: "on" };

describe("joinSchema", () => {
  it("accepts a valid sign-up and cleans it", () => {
    expect(joinSchema.parse(form(valid))).toEqual({
      name: "Khadija",
      phone: "+212612345678",
      birthDay: undefined,
      birthMonth: undefined,
      consent: true,
    });
  });

  it("keeps a full birthday", () => {
    const data = joinSchema.parse(form({ ...valid, birthDay: "29", birthMonth: "2" }));
    expect(data).toMatchObject({ birthDay: 29, birthMonth: 2 });
  });

  it("requires consent", () => {
    expect(errorsOf({ ...valid, consent: "" })).toEqual({ consent: "consentRequired" });
  });

  it("refuses a bad phone and a too-short name", () => {
    expect(errorsOf({ ...valid, name: "K", phone: "123" })).toEqual({
      name: "nameTooShort",
      phone: "invalidPhone",
    });
  });

  it.each([
    [{ birthDay: "12" }],
    [{ birthMonth: "5" }],
    [{ birthDay: "31", birthMonth: "4" }],
    [{ birthDay: "30", birthMonth: "2" }],
  ])("refuses a half or impossible birthday %j", (birthday) => {
    expect(errorsOf({ ...valid, ...birthday })).toEqual({ birthDay: "invalidBirthday" });
  });
});
