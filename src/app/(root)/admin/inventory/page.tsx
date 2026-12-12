import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  AlertTriangle,
  Boxes,
  ExternalLink,
  Package,
  PackageSearch,
  Pencil,
  Plus,
  Wallet,
} from "lucide-react";
import prisma from "@prisma/prisma-client";
import { cn } from "@/lib/utils";
import { StockInput } from "@/components/shared/admin/stock-input";
import { AdminSearch } from "@/components/shared/admin/admin-search";
import { PriceInput } from "@/components/shared/admin/price-input";
import { DeleteVariantButton } from "@/components/shared/admin/delete-variant-button";
import {
  AdminPageHeader,
  EmptyState,
  FilterTabs,
  StatTile,
  Thumb,
} from "@/components/shared/admin/admin-ui";
import { LOW_STOCK_THRESHOLD, stockLevel } from "@/lib/stock-level";
import { formatPLN, pluralizeVariants } from "@/lib/order-summary";

export const metadata = { title: "Magazyn" };

type StockFilter = "all" | "low" | "out";

const STOCK_WHERE: Record<StockFilter, Prisma.ProductItemWhereInput | undefined> =
  {
    all: undefined,
    low: { stock: { gt: 0, lte: LOW_STOCK_THRESHOLD } },
    out: { stock: { lte: 0 } },
  };

const parseStockFilter = (value: unknown): StockFilter =>
  value === "low" || value === "out" ? value : "all";

const STOCK_BADGE = {
  out: { label: "Brak", className: "bg-red-50 text-red-700", dot: "bg-red-500" },
  low: {
    label: "Kończy się",
    className: "bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  ok: {
    label: "Dostępny",
    className: "bg-green-50 text-green-700",
    dot: "bg-green-500",
  },
};

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: { query?: string; stock?: string };
}) {
  const query = (searchParams.query ?? "").trim();
  const filter = parseStockFilter(searchParams.stock);
  const itemWhere = STOCK_WHERE[filter];

  const [products, allItems, productCount] = await Promise.all([
    prisma.product.findMany({
      where: {
        name: { contains: query, mode: "insensitive" },
        ...(itemWhere && { items: { some: itemWhere } }),
      },
      select: {
        id: true,
        name: true,
        imageUrl: true,
        category: { select: { name: true } },
        items: {
          where: itemWhere,
          select: { id: true, options: true, price: true, stock: true },
          orderBy: { id: "asc" },
        },
      },
      orderBy: { name: "asc" },
    }),
    // Плитки й лічильники фільтрів — по всьому складу, без пошуку
    prisma.productItem.findMany({
      select: { price: true, stock: true },
    }),
    prisma.product.count(),
  ]);

  const totals = allItems.reduce(
    (acc, item) => {
      const level = stockLevel(item.stock);
      const units = Math.max(0, item.stock);
      acc.units += units;
      acc.value += units * item.price;
      if (level !== "ok") acc[level] += 1;
      return acc;
    },
    { units: 0, value: 0, low: 0, out: 0 },
  );

  const filterHref = (value: StockFilter) => {
    const params = new URLSearchParams();
    if (query) params.set("query", query);
    if (value !== "all") params.set("stock", value);
    const qs = params.toString();
    return qs ? `/admin/inventory?${qs}` : "/admin/inventory";
  };

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={Package}
        title="Magazyn"
        description="Ceny i stany magazynowe wariantów. Zmiany zapisują się po wyjściu z pola lub Enter."
      >
        <Link
          href="/admin/products/new"
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-600/25 transition-colors hover:bg-violet-700"
        >
          <Plus size={16} aria-hidden />
          Dodaj produkt
        </Link>
      </AdminPageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Produkty"
          icon={Package}
          value={String(productCount)}
          note={pluralizeVariants(allItems.length)}
        />
        <StatTile
          label="Sztuk na stanie"
          icon={Boxes}
          value={totals.units.toLocaleString("pl-PL")}
        />
        <StatTile
          label="Wartość magazynu"
          icon={Wallet}
          value={formatPLN(totals.value)}
          note="Wg aktualnych cen sprzedaży"
        />
        <StatTile
          label="Wymaga uwagi"
          icon={AlertTriangle}
          tone={totals.low + totals.out > 0 ? "warning" : "default"}
          value={String(totals.low + totals.out)}
          note={`Kończy się: ${totals.low} · Brak: ${totals.out}`}
        />
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Filtr stanu magazynowego"
          items={[
            {
              href: filterHref("all"),
              label: "Wszystkie",
              count: allItems.length,
              active: filter === "all",
            },
            {
              href: filterHref("low"),
              label: `Kończy się (≤ ${LOW_STOCK_THRESHOLD})`,
              count: totals.low,
              active: filter === "low",
              dot: "bg-amber-500",
            },
            {
              href: filterHref("out"),
              label: "Brak",
              count: totals.out,
              active: filter === "out",
              dot: "bg-red-500",
            },
          ]}
        />
        <AdminSearch defaultValue={query} placeholder="Szukaj produktu…" />
      </div>

      {products.length === 0 ? (
        <EmptyState icon={PackageSearch} title="Nic nie znaleziono">
          {query ? <>Brak produktów dla frazy „{query}”. </> : null}
          {filter !== "all" && "W tym filtrze nie ma żadnych wariantów. "}
          {(query || filter !== "all") && (
            <Link
              href="/admin/inventory"
              className="font-medium text-violet-700 hover:text-violet-800"
            >
              Wyczyść filtry
            </Link>
          )}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {products.map((product) => {
            const units = product.items.reduce(
              (sum, i) => sum + Math.max(0, i.stock),
              0,
            );
            return (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-gray-100"
              >
                <header className="flex items-center gap-4 border-b border-gray-100 bg-gray-50/70 px-4 py-3">
                  <Thumb src={product.imageUrl} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-gray-900">
                      {product.name}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                      <span className="rounded-full bg-white px-2 py-0.5 font-medium text-gray-600 ring-1 ring-gray-200">
                        {product.category.name}
                      </span>
                      <span>{pluralizeVariants(product.items.length)}</span>
                      {filter === "all" && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="tabular-nums">{units} szt.</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Link
                    href={`/admin/products/${product.id}/edit`}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-gray-500 transition-colors hover:bg-white hover:text-violet-700"
                    title="Edytuj produkt"
                    aria-label={`Edytuj ${product.name}`}
                  >
                    <Pencil size={16} aria-hidden />
                    <span className="hidden sm:inline">Edytuj</span>
                  </Link>
                  <Link
                    href={`/product/${product.id}`}
                    target="_blank"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-white hover:text-violet-700"
                    title="Otwórz w sklepie"
                    aria-label={`Otwórz ${product.name} w sklepie`}
                  >
                    <ExternalLink size={18} />
                  </Link>
                </header>

                {product.items.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-gray-500">
                    Ten produkt nie ma jeszcze wariantów, więc nie jest
                    dostępny w sprzedaży.
                  </p>
                ) : (
                  <>
                    <div className="hidden grid-cols-[minmax(0,1fr)_9rem_9rem_7.5rem_2.25rem] gap-4 px-4 pt-3 text-xs font-medium uppercase tracking-wide text-gray-400 md:grid">
                      <span>Wariant</span>
                      <span>Cena</span>
                      <span>Stan</span>
                      <span>Status</span>
                      <span className="sr-only">Akcje</span>
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {product.items.map((item) => {
                        const badge = STOCK_BADGE[stockLevel(item.stock)];
                        return (
                          <li
                            key={item.id}
                            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-4 py-3 transition-colors hover:bg-gray-50/60 md:grid-cols-[minmax(0,1fr)_9rem_9rem_7.5rem_2.25rem]"
                          >
                            <span className="min-w-0 truncate text-sm font-medium text-gray-800">
                              {item.options || "Standard"}
                            </span>
                            <span className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto md:hidden">
                              <StockBadge {...badge} stock={item.stock} />
                            </span>
                            <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 md:contents">
                              <PriceInput
                                id={item.id}
                                initialPrice={item.price}
                              />
                              <StockInput
                                id={item.id}
                                initialStock={item.stock}
                              />
                              <span className="hidden md:block">
                                <StockBadge {...badge} stock={item.stock} />
                              </span>
                              <span className="ml-auto md:ml-0">
                                <DeleteVariantButton id={item.id} />
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StockBadge({
  label,
  className,
  dot,
  stock,
}: {
  label: string;
  className: string;
  dot: string;
  stock: number;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden />
      {label}
      {stock < 0 && <span className="tabular-nums">({stock})</span>}
    </span>
  );
}
