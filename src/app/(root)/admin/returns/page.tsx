import Link from "next/link";
import type { Prisma, ReturnStatus } from "@prisma/client";
import {
  AlertTriangle,
  Banknote,
  Clock,
  PackageOpen,
  SearchX,
  Undo2,
} from "lucide-react";
import prisma from "@prisma/prisma-client";
import { cn } from "@/lib/utils";
import { AdminSearch } from "@/components/shared/admin/admin-search";
import { ReturnActions } from "@/components/shared/admin/return-actions";
import {
  AdminPageHeader,
  EmptyState,
  FilterTabs,
  StatTile,
  Thumb,
} from "@/components/shared/admin/admin-ui";
import { formatPLN } from "@/lib/order-summary";
import {
  RETURN_STATUS,
  RETURN_STATUSES,
  parseReturnItems,
} from "@/lib/returns";

export const dynamic = "force-dynamic";

export const metadata = { title: "Zwroty" };

const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const parseStatus = (value: unknown): ReturnStatus | null =>
  RETURN_STATUSES.includes(value as ReturnStatus)
    ? (value as ReturnStatus)
    : null;

/** Пошук за номером замовлення чи повернення, клієнтом або e-mailом. */
function searchWhere(query: string): Prisma.ReturnRequestWhereInput {
  if (!query) return {};
  const id = Number(query.replace(/^#/, ""));
  const contains = { contains: query, mode: "insensitive" as const };
  return {
    OR: [
      ...(Number.isInteger(id) && id > 0 ? [{ id }, { orderId: id }] : []),
      { order: { fullName: contains } },
      { order: { email: contains } },
    ],
  };
}

export default async function ReturnsPage({
  searchParams,
}: {
  searchParams: { query?: string; status?: string };
}) {
  const query = (searchParams.query ?? "").trim();
  const status = parseStatus(searchParams.status);
  const bySearch = searchWhere(query);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [returns, grouped, refundedLastMonth, failedRefunds] =
    await Promise.all([
      prisma.returnRequest.findMany({
        where: { ...bySearch, ...(status && { status }) },
        include: {
          order: {
            select: {
              id: true,
              fullName: true,
              email: true,
              deliveredAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.returnRequest.groupBy({
        by: ["status"],
        where: bySearch,
        _count: { _all: true },
      }),
      prisma.returnRequest.aggregate({
        where: { status: "REFUNDED", refundedAt: { gte: monthAgo } },
        _sum: { amount: true },
      }),
      prisma.returnRequest.count({
        where: { status: "RECEIVED", refundError: { not: null } },
      }),
    ]);

  const countOf = (s: ReturnStatus) =>
    grouped.find((g) => g.status === s)?._count._all ?? 0;
  const total = grouped.reduce((sum, g) => sum + g._count._all, 0);

  const tabHref = (value: ReturnStatus | null) => {
    const params = new URLSearchParams();
    if (query) params.set("query", query);
    if (value) params.set("status", value);
    const qs = params.toString();
    return qs ? `/admin/returns?${qs}` : "/admin/returns";
  };

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={Undo2}
        title="Zwroty"
        description="Zgłoszenia klientów w ciągu 14 dni od dostawy. Po odbiorze mebli towar wraca na magazyn, a pieniądze — na kartę klienta (Stripe)."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Nowe zgłoszenia"
          icon={Clock}
          tone={countOf("REQUESTED") > 0 ? "warning" : "default"}
          value={String(countOf("REQUESTED"))}
          note="Czekają na decyzję"
        />
        <StatTile
          label="Czekamy na meble"
          icon={PackageOpen}
          value={String(countOf("ACCEPTED"))}
        />
        <StatTile
          label="Zwrócono (30 dni)"
          icon={Banknote}
          value={formatPLN(refundedLastMonth._sum.amount ?? 0)}
        />
        <StatTile
          label="Błędy zwrotu pieniędzy"
          icon={AlertTriangle}
          tone={failedRefunds > 0 ? "warning" : "default"}
          value={String(failedRefunds)}
          note="Ponów lub oznacz ręcznie"
        />
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Status zwrotu"
          items={[
            {
              href: tabHref(null),
              label: "Wszystkie",
              count: total,
              active: status === null,
            },
            ...RETURN_STATUSES.map((s) => ({
              href: tabHref(s),
              label: RETURN_STATUS[s].label,
              count: countOf(s),
              active: status === s,
              dot: RETURN_STATUS[s].dot,
            })),
          ]}
        />
        <AdminSearch
          defaultValue={query}
          placeholder="Szukaj: nr zamówienia, klient, e-mail"
        />
      </div>

      {returns.length === 0 ? (
        query || status ? (
          <EmptyState icon={SearchX} title="Brak pasujących zwrotów">
            Zmień filtr lub frazę wyszukiwania.{" "}
            <Link
              href="/admin/returns"
              className="font-medium text-violet-700 hover:text-violet-800"
            >
              Pokaż wszystkie
            </Link>
          </EmptyState>
        ) : (
          <EmptyState icon={Undo2} title="Brak zwrotów">
            Gdy klient zgłosi zwrot dostarczonego zamówienia, pojawi się tutaj.
          </EmptyState>
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {returns.map((ret) => {
            const meta = RETURN_STATUS[ret.status];
            const items = parseReturnItems(ret.items);
            return (
              <li
                key={ret.id}
                className={cn(
                  "rounded-2xl border p-4",
                  ret.refundError
                    ? "border-amber-200 bg-amber-50/40"
                    : ret.status === "REQUESTED"
                      ? "border-orange-100 bg-orange-50/20"
                      : "border-gray-100",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900">
                        Zwrot #{ret.id}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          meta.badge,
                        )}
                      >
                        <span
                          className={cn("h-1.5 w-1.5 rounded-full", meta.dot)}
                          aria-hidden
                        />
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      <Link
                        href={`/admin/orders?query=${ret.order.id}`}
                        className="font-medium text-violet-700 hover:text-violet-800"
                      >
                        Zamówienie #{ret.order.id}
                      </Link>
                      {" · "}
                      <span className="font-medium text-gray-700">
                        {ret.order.fullName}
                      </span>{" "}
                      {ret.order.email}
                      {" · zgłoszono "}
                      {dateFormat.format(ret.createdAt)}
                      {ret.order.deliveredAt &&
                        ` · dostarczono ${dateFormat.format(ret.order.deliveredAt)}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold tabular-nums text-gray-900">
                      {formatPLN(ret.amount)}
                    </p>
                    {ret.deliveryRefund > 0 && (
                      <p className="text-xs text-gray-500">
                        w tym dostawa {formatPLN(ret.deliveryRefund)}
                      </p>
                    )}
                  </div>
                </div>

                <ul className="mt-3 flex flex-col gap-2">
                  {items.map((item) => (
                    <li
                      key={item.lineIndex}
                      className="flex items-center gap-3 text-sm"
                    >
                      <Thumb src={item.imageUrl} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-gray-800">
                        {item.name}
                        {item.variant && (
                          <span className="text-gray-500">
                            {" "}
                            · {item.variant}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 tabular-nums text-gray-600">
                        {item.quantity} × {formatPLN(item.unitPrice)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-700">
                  <span className="font-semibold">{ret.reason}</span>
                  {ret.comment && (
                    <p className="mt-0.5 whitespace-pre-line break-words text-gray-600">
                      {ret.comment}
                    </p>
                  )}
                </div>

                {ret.status === "REJECTED" && ret.adminNote && (
                  <p className="mt-2 text-sm text-red-600">
                    Powód odrzucenia: {ret.adminNote}
                  </p>
                )}
                {ret.refundError && (
                  <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-700">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    {ret.refundError}
                  </p>
                )}
                {ret.status === "REFUNDED" && ret.refundedAt && (
                  <p className="mt-2 text-sm text-green-700">
                    Zwrócono {dateFormat.format(ret.refundedAt)}
                    {ret.refundId && (
                      <span className="text-gray-400"> · {ret.refundId}</span>
                    )}
                  </p>
                )}

                {!["REFUNDED", "REJECTED"].includes(ret.status) && (
                  <div className="mt-3 border-t border-gray-100 pt-3">
                    <ReturnActions
                      id={ret.id}
                      status={ret.status}
                      amount={formatPLN(ret.amount)}
                      hasRefundError={Boolean(ret.refundError)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
