import { describe, expect, it } from "vitest";

import {
  emailOnlySchema,
  firstErrorPerField,
  loginSchema,
  newPasswordSchema,
  PASSWORD_MAX_LENGTH,
  signupSchema,
} from "./auth";

function errorsOf(result: { success: boolean; error?: import("zod").ZodError }) {
  return result.error ? firstErrorPerField(result.error) : {};
}

const goodSignup = {
  name: "  Yasmine Alaoui ",
  email: "  Yasmine@Salon.MA ",
  password: "secret123",
  confirmPassword: "secret123",
};

describe("signupSchema", () => {
  it("cleans the name and email and keeps the password as typed", () => {
    expect(signupSchema.parse(goodSignup)).toEqual({
      name: "Yasmine Alaoui",
      email: "yasmine@salon.ma",
      password: "secret123",
      confirmPassword: "secret123",
    });
  });

  it("accepts an Arabic name and a password with spaces", () => {
    const result = signupSchema.safeParse({ ...goodSignup, name: "ياسمين", password: " a b c d ", confirmPassword: " a b c d " });
    expect(result.success).toBe(true);
  });

  it("asks for a name, a real email and 8 characters", () => {
    expect(errorsOf(signupSchema.safeParse({ ...goodSignup, name: "   " }))).toEqual({ name: "nameRequired" });
    expect(errorsOf(signupSchema.safeParse({ ...goodSignup, name: "x".repeat(81) }))).toEqual({ name: "nameTooLong" });
    for (const email of ["", "yasmine", "yasmine@", "@salon.ma", "yas mine@salon.ma"]) {
      expect(errorsOf(signupSchema.safeParse({ ...goodSignup, email })), email).toEqual({ email: "invalidEmail" });
    }
    expect(
      errorsOf(signupSchema.safeParse({ ...goodSignup, password: "1234567", confirmPassword: "1234567" })),
    ).toEqual({ password: "passwordTooShort" });
    const long = "x".repeat(PASSWORD_MAX_LENGTH + 1);
    expect(errorsOf(signupSchema.safeParse({ ...goodSignup, password: long, confirmPassword: long }))).toEqual({
      password: "passwordTooLong",
    });
  });

  it("refuses two different passwords, on the confirm field", () => {
    expect(errorsOf(signupSchema.safeParse({ ...goodSignup, confirmPassword: "secret124" }))).toEqual({
      confirmPassword: "passwordsDontMatch",
    });
  });

  it("reports every wrong field at once", () => {
    expect(errorsOf(signupSchema.safeParse({ name: "", email: "x", password: "1", confirmPassword: "" }))).toEqual({
      name: "nameRequired",
      email: "invalidEmail",
      password: "passwordTooShort",
      confirmPassword: "passwordsDontMatch",
    });
  });
});

describe("loginSchema", () => {
  it("only needs an email and a password (old short passwords still log in)", () => {
    expect(loginSchema.parse({ email: " A@B.ma ", password: "123456" })).toEqual({ email: "a@b.ma", password: "123456" });
    expect(errorsOf(loginSchema.safeParse({ email: "a@b.ma", password: "" }))).toEqual({ password: "passwordRequired" });
    expect(errorsOf(loginSchema.safeParse({ email: "nope", password: "x" }))).toEqual({ email: "invalidEmail" });
  });
});

describe("emailOnlySchema", () => {
  it("checks the email of the 'forgot password' form", () => {
    expect(emailOnlySchema.parse({ email: " A@B.ma" })).toEqual({ email: "a@b.ma" });
    expect(errorsOf(emailOnlySchema.safeParse({ email: "a@b" }))).toEqual({ email: "invalidEmail" });
  });
});

describe("newPasswordSchema", () => {
  it("needs 8 characters, typed twice the same", () => {
    expect(newPasswordSchema.safeParse({ password: "newsecret", confirmPassword: "newsecret" }).success).toBe(true);
    expect(errorsOf(newPasswordSchema.safeParse({ password: "short", confirmPassword: "short" }))).toEqual({
      password: "passwordTooShort",
    });
    expect(errorsOf(newPasswordSchema.safeParse({ password: "newsecret", confirmPassword: "newsecreT" }))).toEqual({
      confirmPassword: "passwordsDontMatch",
    });
  });
});
