"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// ============================================================
// Типи (збігаються з тим, що віддають екшени в CopilotChat)
// ============================================================
export type ChatVariant = {
  variantId: number;
  name: string;
  price: number;
  stock: number;
  availability: "dostępny" | "ostatnie sztuki" | "brak w magazynie";
};

export type ChatProduct = {
  productId: number;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  productUrl: string;
  priceFrom: number | null;
  priceTo: number | null;
  inStock: boolean;
  variants: ChatVariant[];
  colors: { colorId: number; name: string; hex: string }[];
  extras: { extraId: number; name: string; price: number }[];
};

export type ChatCartLine = {
  cartItemId: number;
  name: string;
  variant: string;
  color: string | null;
  colorHex?: string | null;
  imageUrl?: string;
  extras: string[];
  quantity: number;
  lineTotal: string;
};

// ============================================================
// Дрібні елементи
// ============================================================
const formatPLN = (value: number) => `${value.toLocaleString("pl-PL")} zł`;

const priceLabel = (p: ChatProduct) => {
  if (p.priceFrom === null) return "Cena na zapytanie";
  if (p.priceFrom === p.priceTo) return formatPLN(p.priceFrom);
  return `od ${formatPLN(p.priceFrom)}`;
};

const stockState = (p: ChatProduct) => {
  if (!p.inStock) return "out" as const;
  const best = Math.max(...p.variants.map((v) => v.stock));
  return best <= 3 ? ("low" as const) : ("ok" as const);
};

const STOCK_BADGE = {
  ok: { label: "Dostępny", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  low: { label: "Ostatnie sztuki", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  out: { label: "Brak", cls: "bg-rose-50 text-rose-600 ring-rose-200" },
};

const StockBadge: React.FC<{ state: keyof typeof STOCK_BADGE; className?: string }> = ({
  state,
  className,
}) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
      STOCK_BADGE[state].cls,
      className,
    )}
  >
    {STOCK_BADGE[state].label}
  </span>
);

export const ColorDots: React.FC<{
  colors: { name: string; hex: string }[];
  max?: number;
  size?: "sm" | "md";
}> = ({ colors, max = 5, size = "sm" }) => {
  if (!colors.length) return null;
  const shown = colors.slice(0, max);
  const dot = size === "sm" ? "h-3 w-3" : "h-4 w-4";
  return (
    <span className="inline-flex items-center gap-1">
      {shown.map((c) => (
        <span
          key={c.name}
          title={c.name}
          className={cn(dot, "rounded-full ring-1 ring-black/10")}
          style={{ backgroundColor: c.hex }}
        />
      ))}
      {colors.length > max && (
        <span className="text-[10px] text-gray-400">+{colors.length - max}</span>
      )}
    </span>
  );
};

// Фото фіксованого розміру: місце зарезервоване ще до завантаження → нічого не стрибає
export const Thumb: React.FC<{ src?: string; alt: string; className?: string }> = ({
  src,
  alt,
  className,
}) => (
  <div className={cn("shrink-0 overflow-hidden rounded-xl bg-gray-100", className)}>
    {src ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
    ) : null}
  </div>
);

export const CardShell: React.FC<React.PropsWithChildren<{ className?: string }>> = ({
  children,
  className,
}) => (
  <div
    className={cn(
      "my-2 w-full overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm",
      className,
    )}
  >
    {children}
  </div>
);

// ============================================================
// Список товарів (результат searchFurniture)
// ============================================================
const VISIBLE_BY_DEFAULT = 4;

export const ProductListCard: React.FC<{ products: ChatProduct[] }> = ({ products }) => {
  const [expanded, setExpanded] = React.useState(false);
  const visible = expanded ? products : products.slice(0, VISIBLE_BY_DEFAULT);
  const hidden = products.length - visible.length;

  return (
    <CardShell>
      <ul className="divide-y divide-gray-100">
        {visible.map((p) => (
          <li key={p.productId}>
            <Link
              href={p.productUrl}
              className="group flex items-center gap-3 p-2.5 transition-colors hover:bg-violet-50/60"
            >
              <Thumb src={p.imageUrl} alt={p.name} className="h-16 w-16" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-sm font-semibold text-gray-900 group-hover:text-primary">
                    {p.name}
                  </p>
                  <StockBadge state={stockState(p)} />
                </div>
                <p className="mt-0.5 text-[11px] text-gray-400">
                  {p.category}
                  {p.variants.length > 1 && ` · ${p.variants.length} warianty`}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-primary">{priceLabel(p)}</span>
                  <ColorDots colors={p.colors} />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full border-t border-gray-100 py-2 text-xs font-semibold text-primary transition-colors hover:bg-violet-50"
        >
          Pokaż jeszcze {hidden}
        </button>
      )}
    </CardShell>
  );
};

export const ProductListSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <CardShell>
    <ul className="divide-y divide-gray-100">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="flex animate-pulse items-center gap-3 p-2.5">
          <div className="h-16 w-16 rounded-xl bg-gray-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/3 rounded bg-gray-100" />
            <div className="h-2.5 w-1/3 rounded bg-gray-100" />
            <div className="h-3 w-1/4 rounded bg-gray-100" />
          </div>
        </li>
      ))}
    </ul>
  </CardShell>
);

// ============================================================
// Детальна картка (getProductDetails)
// ============================================================
export const ProductDetailCard: React.FC<{ product: ChatProduct }> = ({ product: p }) => (
  <CardShell>
    <Thumb src={p.imageUrl} alt={p.name} className="h-36 w-full rounded-none" />
    <div className="space-y-3 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide text-gray-400">{p.category}</p>
          <p className="text-base font-bold leading-tight text-gray-900">{p.name}</p>
        </div>
        <span className="shrink-0 text-base font-bold text-primary">{priceLabel(p)}</span>
      </div>

      {p.variants.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-semibold text-gray-500">Warianty</p>
          <div className="flex flex-wrap gap-1.5">
            {p.variants.map((v) => (
              <span
                key={v.variantId}
                className={cn(
                  "rounded-lg border px-2 py-1 text-xs",
                  v.stock > 0
                    ? "border-gray-200 text-gray-700"
                    : "border-dashed border-gray-200 text-gray-400 line-through",
                )}
                title={v.availability}
              >
                {v.name} · <b>{formatPLN(v.price)}</b>
              </span>
            ))}
          </div>
        </div>
      )}

      {p.colors.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-semibold text-gray-500">Kolory</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {p.colors.map((c) => (
              <span key={c.colorId} className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                <span
                  className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: c.hex }}
                />
                {c.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {p.extras.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-semibold text-gray-500">Dodatki</p>
          <ul className="space-y-0.5">
            {p.extras.map((e) => (
              <li key={e.extraId} className="flex justify-between gap-2 text-xs text-gray-600">
                <span className="line-clamp-1">{e.name}</span>
                <span className="shrink-0 font-medium">+{formatPLN(e.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        href={p.productUrl}
        className="block rounded-xl bg-primary py-2 text-center text-xs font-semibold text-white transition-opacity hover:opacity-90"
      >
        Zobacz produkt
      </Link>
    </div>
  </CardShell>
);

// ============================================================
// Підтвердження додавання в кошик
// ============================================================
export const CartAddedCard: React.FC<{
  name: string;
  variant: string;
  color: string | null;
  colorHex?: string | null;
  extras: string[];
  quantity: number;
  lineTotal: string;
  cartTotal: string;
  imageUrl?: string;
}> = (p) => (
  <CardShell className="border-emerald-100">
    <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white">
        ✓
      </span>
      Dodano do koszyka
    </div>
    <div className="flex items-center gap-3 p-2.5">
      <Thumb src={p.imageUrl} alt={p.name} className="h-14 w-14" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm font-semibold text-gray-900">{p.name}</p>
        <p className="flex items-center gap-1.5 text-xs text-gray-500">
          {p.variant !== "Standard" && <span>{p.variant}</span>}
          {p.color && (
            <>
              {p.variant !== "Standard" && <span>·</span>}
              {p.colorHex && (
                <span
                  className="h-3 w-3 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: p.colorHex }}
                />
              )}
              <span>{p.color}</span>
            </>
          )}
          {p.quantity > 1 && <span>· {p.quantity} szt.</span>}
        </p>
        {p.extras.length > 0 && (
          <p className="line-clamp-1 text-[11px] text-gray-400">+ {p.extras.join(", ")}</p>
        )}
      </div>
      <span className="shrink-0 text-sm font-bold text-gray-900">{p.lineTotal}</span>
    </div>
    <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2">
      <span className="text-xs text-gray-500">
        Razem w koszyku: <b className="text-gray-900">{p.cartTotal}</b>
      </span>
      <Link
        href="/checkout"
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
      >
        Do kasy →
      </Link>
    </div>
  </CardShell>
);

// ============================================================
// Кошик (showCart)
// ============================================================
export const CartSummaryCard: React.FC<{ lines: ChatCartLine[]; total: string }> = ({
  lines,
  total,
}) => (
  <CardShell>
    <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
      <span className="text-sm font-bold text-gray-900">🛒 Twój koszyk</span>
      <span className="text-xs text-gray-400">{lines.length} poz.</span>
    </div>
    {lines.length === 0 ? (
      <p className="px-3 py-4 text-center text-sm text-gray-400">Koszyk jest pusty</p>
    ) : (
      <ul className="divide-y divide-gray-100">
        {lines.map((l) => (
          <li key={l.cartItemId} className="flex items-center gap-3 p-2.5">
            <Thumb src={l.imageUrl} alt={l.name} className="h-12 w-12" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold text-gray-900">{l.name}</p>
              <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                {l.variant !== "Standard" && <span>{l.variant}</span>}
                {l.color && (
                  <>
                    {l.variant !== "Standard" && <span>·</span>}
                    {l.colorHex && (
                      <span
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                        style={{ backgroundColor: l.colorHex }}
                      />
                    )}
                    <span>{l.color}</span>
                  </>
                )}
                <span>· {l.quantity} szt.</span>
              </p>
              {l.extras.length > 0 && (
                <p className="line-clamp-1 text-[11px] text-gray-400">+ {l.extras.join(", ")}</p>
              )}
            </div>
            <span className="shrink-0 text-sm font-semibold text-gray-900">{l.lineTotal}</span>
          </li>
        ))}
      </ul>
    )}
    <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50/60 px-3 py-2">
      <span className="text-sm text-gray-600">
        Razem: <b className="text-base text-gray-900">{total}</b>
      </span>
      {lines.length > 0 && (
        <Link
          href="/checkout"
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
        >
          Do kasy →
        </Link>
      )}
    </div>
  </CardShell>
);

// Маленький індикатор під час виконання дії
export const ActionPill: React.FC<{ text: string }> = ({ text }) => (
  <div className="my-1.5 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-primary">
    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-primary" />
    {text}
  </div>
);
