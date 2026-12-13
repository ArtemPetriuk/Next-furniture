import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  ClipboardList,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  SearchX,
  Store,
  Truck,
  Wrench,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import prisma from "@prisma/prisma-client";
import { StatusSelect } from "@/components/shared/admin/status-select";
import { AdminSearch } from "@/components/shared/admin/admin-search";
import {
  AdminPageHeader,
  EmptyState,
  FilterTabs,
  Thumb,
} from "@/components/shared/admin/admin-ui";
import {
  formatPLN,
  formatSignedPLN,
  parseOrderSummary,
  deliveryRow,
  pluralizeOrders,
  pluralizeProducts,
} from "@/lib/order-summary";
import {
  ORDER_STATUS,
  ORDER_STATUSES,
  parseOrderStatus,
} from "@/lib/order-status-ui";

// Wyłączamy cache, aby zawsze widzieć najnowsze zamówienia
export const dynamic = "force-dynamic";

export const metadata = { title: "Zamówienia" };

const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Пошук за ім'ям, e-mail, телефоном або номером замовлення (#25 чи 25). */
function searchWhere(query: string): Prisma.OrderWhereInput {
  if (!query) return {};
  const contains = { contains: query, mode: "insensitive" as const };
  const id = Number(query.replace(/^#/, ""));
  return {
    OR: [
      { fullName: contains },
      { email: contains },
      { phone: { contains: query } },
      ...(Number.isInteger(id) && id > 0 && id < 2 ** 31 ? [{ id }] : []),
    ],
  };
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { query?: string; status?: string };
}) {
  const query = (searchParams.query ?? "").trim();
  const status = parseOrderStatus(searchParams.status);
  const bySearch = searchWhere(query);

  const [orders, grouped] = await Promise.all([
    prisma.order.findMany({
      where: { ...bySearch, ...(status && { status }) },
      orderBy: { createdAt: "desc" },
      include: ORDER_INCLUDE,
    }),
    // Лічильники вкладок враховують пошук, але не сам статус
    prisma.order.groupBy({
      by: ["status"],
      where: bySearch,
      _count: { _all: true },
    }),
  ]);

  const counts = Object.fromEntries(
    grouped.map((g) => [g.status, g._count._all]),
  ) as Partial<Record<string, number>>;
  const total = grouped.reduce((sum, g) => sum + g._count._all, 0);

  const tabHref = (value: string | null) => {
    const params = new URLSearchParams();
    if (query) params.set("query", query);
    if (value) params.set("status", value);
    const qs = params.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={ClipboardList}
        title="Zamówienia"
        description={
          query
            ? `Znaleziono ${pluralizeOrders(total)} dla „${query}”`
            : `Łącznie ${pluralizeOrders(total)}`
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Filtr statusu zamówienia"
          items={[
            {
              href: tabHref(null),
              label: "Wszystkie",
              count: total,
              active: status === null,
            },
            ...ORDER_STATUSES.map((s) => ({
              href: tabHref(s),
              label: ORDER_STATUS[s].label,
              count: counts[s] ?? 0,
              active: status === s,
              dot: ORDER_STATUS[s].dot,
            })),
          ]}
        />
        <AdminSearch
          defaultValue={query}
          placeholder="Szukaj: klient, e-mail, telefon, nr"
        />
      </div>

      {orders.length === 0 ? (
        query || status ? (
          <EmptyState icon={SearchX} title="Brak pasujących zamówień">
            Zmień filtr lub frazę wyszukiwania.{" "}
            <Link
              href="/admin/orders"
              className="font-medium text-violet-700 hover:text-violet-800"
            >
              Pokaż wszystkie
            </Link>
          </EmptyState>
        ) : (
          <EmptyState icon={ClipboardList} title="Brak zamówień">
            Kiedy klient złoży zamówienie, pojawi się ono tutaj.
          </EmptyState>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

const ORDER_INCLUDE = {
  _count: { select: { returns: true } },
} satisfies Prisma.OrderInclude;

type Order = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function OrderCard({ order }: { order: Order }) {
  const summary = parseOrderSummary(order);
  const initials = order.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-100">
      {/* Шапка: номер, дата, сума, статус */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-100 bg-gray-50/70 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="text-lg font-bold text-gray-900">#{order.id}</span>
          <time
            dateTime={order.createdAt.toISOString()}
            className="text-sm text-gray-500"
          >
            {dateFormat.format(order.createdAt)}
          </time>
        </div>
        <span className="text-sm text-gray-500">
          {pluralizeProducts(summary.unitsCount)}
        </span>
        {summary.delivery?.method && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
            {summary.delivery.method === "PICKUP" ? (
              <Store size={12} aria-hidden />
            ) : (
              <Truck size={12} aria-hidden />
            )}
            {summary.delivery.name}
          </span>
        )}
        {summary.hasMontage && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
            <Wrench size={12} aria-hidden /> Montaż
          </span>
        )}
        {order._count.returns > 0 && (
          <Link
            href={`/admin/returns?query=${order.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700 hover:bg-orange-100"
          >
            <Undo2 size={12} aria-hidden /> Zwrot
          </Link>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="text-lg font-bold tabular-nums text-gray-900">
            {formatPLN(summary.total)}
          </span>
          <StatusSelect id={order.id} currentStatus={order.status} />
        </div>
      </header>

      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[16rem_minmax(0,1fr)_15rem]">
        {/* Klient */}
        <section aria-label="Klient" className="min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
              {initials || "?"}
            </div>
            <div className="min-w-0">
              <div className="truncate font-semibold text-gray-900">
                {order.fullName}
              </div>
              <div className="text-xs text-gray-500">
                {order.userId ? "Klient z kontem" : "Gość"}
              </div>
            </div>
          </div>

          <ul className="mt-3 flex flex-col gap-1.5 text-sm">
            <ContactRow icon={Mail}>
              <a
                href={`mailto:${order.email}`}
                className="break-all text-gray-700 hover:text-violet-700"
              >
                {order.email}
              </a>
            </ContactRow>
            <ContactRow icon={Phone}>
              <a
                href={`tel:${order.phone.replace(/\s+/g, "")}`}
                className="text-gray-700 hover:text-violet-700"
              >
                {order.phone}
              </a>
            </ContactRow>
            <ContactRow icon={MapPin}>
              <span className="text-gray-700">{order.address}</span>
            </ContactRow>
          </ul>

          {order.comment && (
            <div className="mt-3 flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <MessageSquare
                size={14}
                className="mt-px shrink-0 text-amber-600"
                aria-hidden
              />
              <span className="whitespace-pre-line">{order.comment}</span>
            </div>
          )}
        </section>

        {/* Pozycje */}
        <section aria-label="Pozycje zamówienia" className="min-w-0">
          {summary.lines.length === 0 ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
              Brak danych o produktach
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {summary.lines.map((line) => (
                <li key={line.key} className="flex gap-3">
                  <Thumb src={line.imageUrl} />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      {line.productId != null ? (
                        <Link
                          href={`/product/${line.productId}`}
                          target="_blank"
                          className="font-medium text-gray-900 hover:text-violet-700"
                        >
                          {line.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-gray-900">
                          {line.name}
                        </span>
                      )}
                      <span className="shrink-0 font-semibold tabular-nums text-gray-900">
                        {formatPLN(line.lineTotal)}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-medium text-gray-700">
                        {line.variant ?? "Standard"}
                      </span>
                      {line.color && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-gray-300"
                            style={{ backgroundColor: line.color.hex }}
                            aria-hidden
                          />
                          {line.color.name}
                        </span>
                      )}
                      <span className="tabular-nums">
                        <b className="font-semibold text-violet-700">
                          {line.quantity} szt.
                        </b>{" "}
                        × {formatPLN(line.unitPrice)}
                      </span>
                    </div>

                    {line.additions.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 border-l-2 border-violet-100 pl-2 text-xs text-gray-500">
                        {line.additions.map((a, i) => (
                          <li key={i} className="flex justify-between gap-3">
                            <span>+ {a.name}</span>
                            <span className="shrink-0 tabular-nums">
                              {formatSignedPLN(a.price)} / szt.
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Rozliczenie */}
        <section aria-label="Rozliczenie">
          <dl className="space-y-1.5 rounded-xl bg-gray-50 p-4 text-sm tabular-nums text-gray-600">
            <div className="flex justify-between gap-3">
              <dt>{pluralizeProducts(summary.unitsCount)}</dt>
              <dd>{formatPLN(summary.itemsSubtotal)}</dd>
            </div>
            {summary.charges.map((charge, i) => (
              <div
                key={i}
                className="flex justify-between gap-3"
                title={
                  charge.inferred
                    ? "Wyliczono z różnicy między sumą zamówienia a pozycjami (starsze zamówienie)"
                    : undefined
                }
              >
                <dt>
                  {charge.name}
                  {charge.inferred && <span className="text-gray-400">*</span>}
                </dt>
                <dd>{formatSignedPLN(charge.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3">
              <dt>{deliveryRow(summary).label}</dt>
              <dd>{deliveryRow(summary).value}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-gray-200 pt-2">
              <dt className="font-semibold text-gray-900">Razem</dt>
              <dd className="text-base font-bold text-violet-700">
                {formatPLN(summary.total)}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </article>
  );
}

function ContactRow({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-2">
      <Icon size={15} className="mt-0.5 shrink-0 text-gray-400" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}
