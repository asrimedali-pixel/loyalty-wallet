import { ArrowLeft, ChevronLeft, ChevronRight, Search, UserRound } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { getCustomerList } from "@/lib/data/stats";
import { CUSTOMERS_PER_PAGE, pageNumber, searchText } from "@/lib/stats/dashboard";
import { requireMerchant } from "../merchant-gate";

/** Phase 5: the owner's customers, with search by name or phone. */
export default function CustomersPage(props: PageProps<"/[locale]/dashboard/customers">) {
  return (
    <Suspense fallback={<CustomersSkeleton />}>
      <CustomersContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function CustomersContent({ searchParams }: { searchParams: PageProps<"/[locale]/dashboard/customers">["searchParams"] }) {
  const { role } = await requireMerchant();
  const t = await getTranslations("Customers");
  const tCommon = await getTranslations("Common");
  if (role !== "owner") {
    return <p className="rounded-3xl border bg-card p-6 text-center">{t("ownerOnly")}</p>;
  }

  const params = await searchParams;
  const query = searchText(params.q);
  const page = pageNumber(params.page);
  const { customers, total } = await getCustomerList(query, page, CUSTOMERS_PER_PAGE);
  const pages = Math.max(1, Math.ceil(total / CUSTOMERS_PER_PAGE));
  const format = await getFormatter();
  const date = (value: string) => format.dateTime(new Date(value), { day: "numeric", month: "short", year: "numeric" });
  const pageHref = (target: number) => ({
    pathname: "/dashboard/customers" as const,
    query: { ...(query ? { q: query } : {}), ...(target > 1 ? { page: String(target) } : {}) },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-gold-light">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tCommon("back")}
      </Link>
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* A plain form: works even before the page's scripts load. */}
      <form role="search" className="flex gap-2" method="get">
        <label htmlFor="customer-search" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="customer-search"
          name="q"
          type="search"
          defaultValue={query}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          maxLength={80}
          data-testid="customer-search"
        />
        <Button type="submit" size="lg">
          <Search aria-hidden />
          <span className="max-sm:sr-only">{t("search")}</span>
        </Button>
      </form>

      <p className="text-sm text-muted-foreground" data-testid="customers-total">
        {query ? t("found", { count: total, query }) : t("total", { count: total })}
      </p>

      {customers.length === 0 ? (
        <p className="rounded-3xl border border-dashed bg-card/60 p-8 text-center text-muted-foreground">
          {query ? t("noMatch") : t("empty")}
        </p>
      ) : (
        <>
          {/* Phones: one card per customer */}
          <ul className="divide-y rounded-3xl border bg-card shadow-soft md:hidden" data-testid="customer-cards">
            {customers.map((customer) => (
              <li key={customer.id} className="flex items-start gap-3 p-4">
                <UserRound className="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold">{customer.name}</p>
                  <a href={`tel:${customer.phone}`} className="block text-sm text-brand ltr-text" dir="ltr">
                    {customer.phone}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {t("visitsCount", { count: customer.visits })} ·{" "}
                    {customer.lastVisitAt ? t("lastVisitOn", { date: date(customer.lastVisitAt) }) : t("neverCame")}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {/* Computers: a table */}
          <div className="hidden overflow-hidden rounded-3xl border bg-card shadow-soft md:block">
            <table className="w-full text-sm" data-testid="customer-table">
              <thead className="bg-secondary/60 text-start text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="p-3 text-start font-medium">{t("columns.name")}</th>
                  <th scope="col" className="p-3 text-start font-medium">{t("columns.phone")}</th>
                  <th scope="col" className="p-3 text-end font-medium">{t("columns.visits")}</th>
                  <th scope="col" className="p-3 text-start font-medium">{t("columns.lastVisit")}</th>
                  <th scope="col" className="p-3 text-end font-medium">{t("columns.rewards")}</th>
                  <th scope="col" className="p-3 text-start font-medium">{t("columns.joined")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td className="p-3 font-semibold">{customer.name}</td>
                    <td className="p-3">
                      <a href={`tel:${customer.phone}`} className="text-brand hover:underline ltr-text" dir="ltr">
                        {customer.phone}
                      </a>
                    </td>
                    <td className="p-3 text-end tabular-nums">{format.number(customer.visits)}</td>
                    <td className="p-3">
                      {customer.lastVisitAt ? date(customer.lastVisitAt) : (
                        <span className="text-muted-foreground">{t("neverCame")}</span>
                      )}
                    </td>
                    <td className="p-3 text-end tabular-nums">{format.number(customer.rewards)}</td>
                    <td className="p-3 text-muted-foreground">{date(customer.joinedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label={t("pages")}>
          {page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page - 1)} data-testid="previous-page">
                <ChevronLeft className="rtl:rotate-180" aria-hidden />
                {t("previous")}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">{t("pageOf", { page, pages })}</span>
          {page < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page + 1)} data-testid="next-page">
                {t("next")}
                <ChevronRight className="rtl:rotate-180" aria-hidden />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}

function CustomersSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6" aria-busy>
      <div className="h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
      <div className="h-12 animate-pulse rounded-2xl bg-muted" />
      <div className="h-96 animate-pulse rounded-3xl bg-card/80" />
    </div>
  );
}
