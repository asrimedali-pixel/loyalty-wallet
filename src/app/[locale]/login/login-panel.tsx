"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import type { AuthErrorKey } from "@/components/auth/auth-fields";
import { ForgotPasswordForm } from "./forgot-password-form";
import { MagicLinkForm } from "./magic-link-form";
import { PasswordLoginForm } from "./password-login-form";

/** Problems the address can report: /login?error=link (expired email link), ?error=google. */
function errorFromAddress(value: string | null): AuthErrorKey | null {
  if (value === "link") return "linkInvalid";
  if (value === "google") return "googleFailed";
  return null;
}

/**
 * The login page: email + password first. "Forgot password?" and "Receive a
 * link by email" open on the same page, keeping the email already typed.
 */
export function LoginPanel() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"password" | "forgot" | "link">("password");
  const [email, setEmail] = useState("");
  const backToPassword = () => setMode("password");

  if (mode === "forgot") {
    return <ForgotPasswordForm email={email} onEmailChange={setEmail} onBack={backToPassword} />;
  }
  if (mode === "link") {
    return <MagicLinkForm email={email} onEmailChange={setEmail} onBack={backToPassword} />;
  }
  return (
    <PasswordLoginForm
      email={email}
      onEmailChange={setEmail}
      initialError={errorFromAddress(searchParams.get("error"))}
      onForgotPassword={() => setMode("forgot")}
      onUseLink={() => setMode("link")}
    />
  );
}
