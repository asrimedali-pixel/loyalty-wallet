import { Ban, Banknote, CalendarX, Mail, MessageCircle, RotateCw } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { getSupportContact } from "@/lib/billing/support";
import { requireMerchant } from "../merchant-gate";

/**
 * Shown instead of the dashboard when the subscription has ended or the
 * business is suspended. Written in Darija AND French on the same screen.
 * Customers' cards keep working (the database only stops new stamps, offers
 * and sign-ups).
 */
export default function BlockedPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl bg-muted" />}>
      <BlockedContent />
    </Suspense>
  );
}

async function BlockedContent() {
  const { merchant, access, role } = await requireMerchant({ allowBlocked: true });
  if (access.active) redirect({ href: "/dashboard", locale: await getLocale() });

  const support = getSupportContact();
  // A suspended business is unblocked by you (activate), not by paying.
  const canPay = access.reason !== "suspended";
  const Icon = access.reason === "suspended" ? Ban : CalendarX;
  const languages = [
    { locale: "ar-MA", lang: "ar", dir: "rtl" },
    { locale: "fr-MA", lang: "fr", dir: "ltr" },
  ] as const;

  const texts = await Promise.all(
    languages.map(async (language) => {
      const t = await getTranslations({ locale: language.locale, namespace: "Blocked" });
      const format = await getFormatter({ locale: language.locale });
      const date = format.dateTime(new Date(`${merchant.paid_until}T12:00:00Z`), {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
      return {
        ...language,
        title: access.reason === "suspended" ? t("suspendedTitle") : t("expiredTitle"),
        body: access.reason === "suspended" ? t("suspendedBody") : t("expiredBody", { date }),
        cardsWork: t("cardsWork"),
        next: role === "owner" ? t("ownerNext") : t("staffNext"),
      };
    }),
  );
  const t = await getTranslations("Blocked");

  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="blocked">
      <div className="flex flex-col items-center gap-2 pt-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger ring-1 ring-danger/25">
          <Icon className="size-7" aria-hidden />
        </span>
        <p className="text-lg font-bold">{merchant.name}</p>
      </div>

      {texts.map((text) => (
        <section
          key={text.lang}
          lang={text.lang}
          dir={text.dir}
          className="space-y-2 rounded-3xl border bg-card p-5 shadow-soft"
          data-testid={`blocked-${text.lang}`}
        >
          <h1 className="text-xl font-bold">{text.title}</h1>
          <p>{text.body}</p>
          <p className="text-muted-foreground">{text.cardsWork}</p>
          <p className="font-medium">{text.next}</p>
        </section>
      ))}

      {/* Online payment (e.g. CMI) is not built yet. When getOnlinePaymentProvider()
          (src/lib/billing/online-payment.ts) returns a provider, add a "Pay online" button here. */}
      {role === "owner" && (canPay || support.whatsappUrl || support.email) && (
        <div className="flex flex-wrap justify-center gap-2">
          {canPay && (
            <Button asChild size="lg">
              <Link href="/dashboard/pay" data-testid="blocked-pay">
                <Banknote aria-hidden />
                {t("pay")}
              </Link>
            </Button>
          )}
          {support.whatsappUrl && (
            <Button asChild size="lg" variant={canPay ? "outline" : "default"}>
              <a href={support.whatsappUrl} target="_blank" rel="noreferrer" data-testid="support-whatsapp">
                <MessageCircle aria-hidden />
                {t("whatsapp")}
              </a>
            </Button>
          )}
          {support.email && (
            <Button asChild variant="outline" size="lg">
              <a href={`mailto:${support.email}`} data-testid="support-email">
                <Mail aria-hidden />
                <span className="ltr-text" dir="ltr">
                  {support.email}
                </span>
              </a>
            </Button>
          )}
        </div>
      )}

      <div className="flex justify-center">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard">
            <RotateCw aria-hidden />
            {t("tryAgain")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
