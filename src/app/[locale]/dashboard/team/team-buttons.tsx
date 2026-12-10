"use client";

import { UserMinus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cancelInvite, removeStaff, type TeamResult } from "./actions";

function useTeamAction() {
  const t = useTranslations("Team");
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<TeamResult>, successMessage: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(successMessage);
      else toast.error(t(`errors.${result.error ?? "generic"}`));
    });
  }
  return { t, pending, run };
}

export function CancelInviteButton({ inviteId }: { inviteId: string }) {
  const { t, pending, run } = useTeamAction();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => run(() => cancelInvite(inviteId), t("inviteCancelled"))}
    >
      <X aria-hidden />
      {t("cancelInvite")}
    </Button>
  );
}

export function RemoveStaffButton({ userId, name }: { userId: string; name: string }) {
  const { t, pending, run } = useTeamAction();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-destructive hover:text-destructive"
      disabled={pending}
      onClick={() => {
        if (window.confirm(t("removeConfirm", { name }))) run(() => removeStaff(userId), t("removed"));
      }}
    >
      <UserMinus aria-hidden />
      {t("remove")}
    </Button>
  );
}
