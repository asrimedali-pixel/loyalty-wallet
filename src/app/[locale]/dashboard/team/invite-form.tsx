"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/card-designer/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FieldErrors } from "@/lib/validation/merchant";
import { toFieldErrors } from "@/lib/validation/merchant";
import { staffInviteSchema } from "@/lib/validation/team";
import { inviteStaff } from "./actions";

/** Email + optional name of the person to add. */
export function InviteForm() {
  const t = useTranslations("Team");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  function submit() {
    const input = { email, displayName };
    const check = staffInviteSchema.safeParse(input);
    if (!check.success) {
      setErrors(toFieldErrors(check.error));
      return;
    }
    startTransition(async () => {
      const result = await inviteStaff(input);
      if (!result.ok) {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        else toast.error(t(`errors.${result.error ?? "generic"}`));
        return;
      }
      toast.success(t("invited", { email: check.data.email }));
      setEmail("");
      setDisplayName("");
      setErrors({});
    });
  }

  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FormField id="staff-email" label={t("emailLabel")} error={errors.email}>
        <Input
          id="staff-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          dir="ltr"
          placeholder="nom@exemple.com"
          value={email}
          aria-invalid={Boolean(errors.email)}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((current) => ({ ...current, email: undefined }));
          }}
        />
      </FormField>
      <FormField id="staff-name" label={t("nameLabel")} optional error={errors.displayName}>
        <Input
          id="staff-name"
          autoComplete="off"
          placeholder={t("namePlaceholder")}
          value={displayName}
          aria-invalid={Boolean(errors.displayName)}
          onChange={(event) => {
            setDisplayName(event.target.value);
            setErrors((current) => ({ ...current, displayName: undefined }));
          }}
        />
      </FormField>
      <Button type="submit" disabled={pending} className="sm:col-span-2" data-testid="invite-submit">
        <UserPlus aria-hidden />
        {pending ? t("inviting") : t("invite")}
      </Button>
    </form>
  );
}
