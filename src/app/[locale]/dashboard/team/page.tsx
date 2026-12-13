import { ArrowLeft, Clock, UserRound } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CopyButton } from "@/components/layout/copy-button";
import { Link } from "@/i18n/navigation";
import { getTeam, type PendingInvite, type TeamMember } from "@/lib/data/team";
import { getSiteUrl } from "@/lib/env";
import { requireMerchant } from "../merchant-gate";
import { InviteForm } from "./invite-form";
import { CancelInviteButton, RemoveStaffButton } from "./team-buttons";

/** The owner adds and removes the people who may scan cards at the counter. */
export default function TeamPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <TeamContent />
    </Suspense>
  );
}

async function TeamContent() {
  const { role, merchant } = await requireMerchant();
  const t = await getTranslations("Team");
  const tCommon = await getTranslations("Common");
  if (role !== "owner") {
    return <p className="rounded-3xl border bg-card p-6 text-center">{t("ownerOnly")}</p>;
  }

  const { members, invites } = await getTeam(merchant.id);
  const loginUrl = `${getSiteUrl()}/login`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tCommon("back")}
      </Link>
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
        <h2 className="font-bold">{t("inviteTitle")}</h2>
        <InviteForm />
        <div className="space-y-2 rounded-2xl bg-secondary/60 p-4 text-sm">
          <p>{t("howToJoin")}</p>
          <p className="font-mono font-semibold break-all ltr-text" dir="ltr" data-testid="staff-login-url">
            {loginUrl.replace(/^https?:\/\//, "")}
          </p>
          <CopyButton value={loginUrl} label={t("copyLoginLink")} copiedLabel={t("copied")} />
          <p className="text-muted-foreground">{t("oneBusinessNote")}</p>
        </div>
      </section>

      {invites.length > 0 && <PendingInvites invites={invites} />}
      <Members members={members} />
    </div>
  );
}

async function PendingInvites({ invites }: { invites: PendingInvite[] }) {
  const t = await getTranslations("Team");
  return (
    <section className="space-y-3">
      <h2 className="font-bold">{t("pendingTitle")}</h2>
      <ul className="divide-y rounded-3xl border bg-card shadow-soft" data-testid="pending-invites">
        {invites.map((invite) => (
          <li key={invite.id} className="flex items-center gap-3 p-4">
            <Clock className="size-5 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 flex-1">
              {invite.displayName && <p className="font-semibold">{invite.displayName}</p>}
              <p className="truncate text-sm text-muted-foreground ltr-text" dir="ltr">
                {invite.email}
              </p>
            </div>
            <CancelInviteButton inviteId={invite.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Members({ members }: { members: TeamMember[] }) {
  const t = await getTranslations("Team");
  const format = await getFormatter();
  return (
    <section className="space-y-3">
      <h2 className="font-bold">{t("membersTitle")}</h2>
      <ul className="divide-y rounded-3xl border bg-card shadow-soft" data-testid="team-members">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center gap-3 p-4">
            <UserRound className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {member.displayName ?? member.email.split("@")[0]}
                {member.isMe && <span className="font-normal text-muted-foreground"> {t("you")}</span>}
              </p>
              <p className="truncate text-sm text-muted-foreground ltr-text" dir="ltr">
                {member.email}
              </p>
              <p className="text-xs text-muted-foreground">
                {member.role === "owner" ? t("roleOwner") : t("roleStaff")} ·{" "}
                {t("joinedOn", { date: format.dateTime(new Date(member.joinedAt), { day: "numeric", month: "long" }) })}
              </p>
            </div>
            {member.role === "staff" && !member.isMe && (
              <RemoveStaffButton userId={member.userId} name={member.displayName ?? member.email} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
