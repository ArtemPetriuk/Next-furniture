/* eslint-disable @next/next/no-img-element -- мініатюри товарів, як у product-card */
import Link from "next/link";
import { OrderStatus } from "@prisma/client";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Package,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SalesChart } from "@/components/shared/admin/sales-chart";
import {
  getLowStock,
  getRecentOrders,
  getSalesStats,
  LOW_STOCK_THRESHOLD,
  parseStatsPeriod,
  STATS_PERIODS,
  StatsPeriod,
} from "@/lib/admin-stats";
import { formatPLN } from "@/lib/order-summary";

// Статистика має бути актуальною при кожному відкритті
export const dynamic = "force-dynamic";

const PREVIOUS_LABEL: Record<StatsPeriod, string | null> = {
  "30d": "poprzednie 30 dni",
  "12m": "poprzednie 12 miesięcy",
  all: null,
};

const STATUS_BADGE: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: { label: "W toku", className: "bg-orange-50 text-orange-700" },
  SUCCEEDED: { label: "Opłacone", className: "bg-green-50 text-green-700" },
  CANCELLED: { label: "Anulowane", className: "bg-red-50 text-red-700" },
};

const NAV_LINKS = [
  { href: "/admin/inventory", label: "Magazyn", icon: Package },
  { href: "/admin/orders", label: "Zamówienia", icon: ClipboardList },
  { href: "/admin/products/new", label: "Dodaj produkt", icon: Plus },
];

export default async function AdminPage({
  searchParams,
}: {
  searchParams: { period?: string };
}) {
  const period = parseStatsPeriod(searchParams.period);

  const [stats, lowStock, recentOrders] = await Promise.all([
    getSalesStats(period),
    getLowStock(50),
    getRecentOrders(5),
  ]);

  const { current, previous } = stats;
  const previousLabel = PREVIOUS_LABEL[period];
  const topMax = Math.max(1, ...stats.topProducts.map((p) => p.revenue));

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      {/* Nagłówek + skróty do sekcji */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">
            Panel administratora
          </h1>
          <p className="mt-1 text-gray-500">Sprzedaż, zamówienia i magazyn.</p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Sekcje panelu">
          {NAV_LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Wybór okresu */}
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <nav
          aria-label="Okres statystyk"
          className="inline-flex w-fit rounded-xl bg-gray-100 p-1"
        >
          {STATS_PERIODS.map((p) => {
            const active = p.value === period;
            return (
              <Link
                key={p.value}
                href={`/admin?period=${p.value}`}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-800",
                )}
              >
                {p.label}
              </Link>
            );
          })}
        </nav>
        <span className="text-sm text-gray-500">{stats.rangeLabel}</span>
      </div>

      {/* Kafelki KPI */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Przychód"
          value={formatPLN(current.revenue)}
          note="Tylko opłacone zamówienia"
          delta={<Delta now={current.revenue} before={previous?.revenue} vs={previousLabel} />}
        />
        <StatTile
          label="Opłacone zamówienia"
          value={String(current.paidOrders)}
          note={`W toku: ${stats.pendingOrders} · Anulowane: ${stats.cancelledOrders}`}
          delta={<Delta now={current.paidOrders} before={previous?.paidOrders} vs={previousLabel} />}
        />
        <StatTile
          label="Średnia wartość zamówienia"
          value={current.paidOrders ? formatPLN(current.avgOrderValue) : "—"}
          delta={
            <Delta
              now={current.avgOrderValue}
              before={previous?.paidOrders ? previous.avgOrderValue : undefined}
              vs={previousLabel}
            />
          }
        />
        <StatTile
          label="Sprzedane sztuki"
          value={String(current.unitsSold)}
          delta={<Delta now={current.unitsSold} before={previous?.unitsSold} vs={previousLabel} />}
        />
      </div>

      {/* Wykres przychodu */}
      <section className="mb-6 rounded-2xl border border-gray-100 p-4 sm:p-6">
        <h2 className="mb-1 text-lg font-bold text-gray-800">
          Przychód {stats.granularity === "day" ? "dzienny" : "miesięczny"}
        </h2>
        <p className="mb-5 text-sm text-gray-500">
          Suma opłaconych zamówień, wg daty złożenia (czas polski)
        </p>
        <SalesChart series={stats.series} granularity={stats.granularity} />
      </section>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Najlepiej sprzedające się */}
        <section className="rounded-2xl border border-gray-100 p-4 sm:p-6">
          <h2 className="mb-1 text-lg font-bold text-gray-800">
            Najlepiej sprzedające się
          </h2>
          <p className="mb-4 text-sm text-gray-500">
            Top {stats.topProducts.length || 5} wg przychodu w wybranym okresie
          </p>

          {stats.topProducts.length === 0 ? (
            <EmptyNote>Brak sprzedaży w tym okresie</EmptyNote>
          ) : (
            <ol className="flex flex-col gap-4">
              {stats.topProducts.map((product, i) => (
                <li key={product.key} className="flex items-center gap-3">
                  <span className="w-4 shrink-0 text-sm font-semibold tabular-nums text-gray-400">
                    {i + 1}
                  </span>
                  <Thumb src={product.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      {product.productId != null ? (
                        <Link
                          href={`/product/${product.productId}`}
                          className="truncate font-medium text-gray-900 hover:text-violet-700"
                        >
                          {product.name}
                        </Link>
                      ) : (
                        <span className="truncate font-medium text-gray-900">
                          {product.name}{" "}
                          <span className="text-xs font-normal text-gray-400">
                            (usunięty)
                          </span>
                        </span>
                      )}
                      <span className="shrink-0 font-semibold tabular-nums text-gray-900">
                        {formatPLN(product.revenue)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-violet-100">
                        <div
                          className="h-2 rounded-full bg-violet-600"
                          style={{ width: `${(product.revenue / topMax) * 100}%` }}
                        />
                      </div>
                      <span className="w-14 shrink-0 text-right text-xs tabular-nums text-gray-500">
                        {product.quantity} szt.
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Kończy się w magazynie */}
        <section className="flex flex-col rounded-2xl border border-gray-100 p-4 sm:p-6">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-gray-800">
              Kończy się w magazynie
            </h2>
            {lowStock.total > 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {lowStock.total}
              </span>
            )}
          </div>
          <p className="mb-4 text-sm text-gray-500">
            Warianty z ilością ≤ {LOW_STOCK_THRESHOLD} szt. — kliknij, aby
            uzupełnić w magazynie
          </p>

          {lowStock.items.length === 0 ? (
            <EmptyNote>Wszystkie warianty mają zapas powyżej {LOW_STOCK_THRESHOLD} szt.</EmptyNote>
          ) : (
            <ul className="-mx-2 max-h-[340px] overflow-y-auto">
              {lowStock.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/admin/inventory?query=${encodeURIComponent(item.product.name)}`}
                    className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-gray-50"
                  >
                    <Thumb src={item.product.imageUrl} small />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-gray-900">
                        {item.product.name}
                      </div>
                      <div className="truncate text-xs text-gray-500">
                        {item.options || "Standard"}
                      </div>
                    </div>
                    <StockBadge stock={item.stock} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {lowStock.total > lowStock.items.length && (
            <p className="mt-2 text-xs text-gray-400">
              Pokazano {lowStock.items.length} z {lowStock.total}
            </p>
          )}
        </section>
      </div>

      {/* Ostatnie zamówienia */}
      <section className="rounded-2xl border border-gray-100 p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-gray-800">Ostatnie zamówienia</h2>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-sm font-medium text-violet-700 hover:text-violet-800"
          >
            Wszystkie <ArrowRight size={14} />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <EmptyNote>Brak zamówień</EmptyNote>
        ) : (
          <ul className="divide-y divide-gray-100">
            {recentOrders.map((order) => {
              const badge = STATUS_BADGE[order.status];
              return (
                <li
                  key={order.id}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[4rem_1fr_9rem_7rem_6.5rem]"
                >
                  <span className="font-semibold text-gray-800">#{order.id}</span>
                  <span className="truncate text-gray-700">{order.fullName}</span>
                  <span className="hidden text-gray-500 sm:block">
                    {order.createdAt.toLocaleString("pl-PL", {
                      timeZone: "Europe/Warsaw",
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="text-right font-semibold tabular-nums text-gray-900">
                    {formatPLN(order.totalAmount)}
                  </span>
                  <span
                    className={cn(
                      "col-start-3 w-fit justify-self-end rounded-full px-2.5 py-0.5 text-xs font-semibold sm:col-start-auto",
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StatTile({
  label,
  value,
  note,
  delta,
}: {
  label: string;
  value: string;
  note?: string;
  delta?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-gray-50 p-5">
      <div className="text-sm font-medium text-gray-500">{label}</div>
      <div className="mt-2 text-3xl font-bold text-gray-900">{value}</div>
      {delta}
      {note && <div className="mt-1 text-xs text-gray-400">{note}</div>}
    </div>
  );
}

/** Зміна відносно попереднього періоду; нічого не показує, якщо порівнювати нема з чим. */
function Delta({
  now,
  before,
  vs,
}: {
  now: number;
  before: number | undefined;
  vs: string | null;
}) {
  if (!vs || !before) return null;

  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : null;
  const tone =
    pct > 0 ? "text-green-700" : pct < 0 ? "text-red-600" : "text-gray-500";

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs">
      <span className={cn("inline-flex items-center font-semibold", tone)}>
        {Icon && <Icon size={14} aria-hidden />}
        {pct === 0 ? "bez zmian" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`}
      </span>
      <span className="text-gray-400">vs {vs}</span>
    </div>
  );
}

function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        {stock < 0 ? `Brak (${stock})` : "Brak"}
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-800">
      {stock} szt.
    </span>
  );
}

function Thumb({ src, small }: { src: string | null; small?: boolean }) {
  const size = small ? "h-10 w-10" : "h-12 w-12";
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn(size, "shrink-0 rounded-lg bg-gray-50 object-contain")}
    />
  ) : (
    <div className={cn(size, "shrink-0 rounded-lg bg-gray-100")} />
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
      {children}
    </div>
  );
}
