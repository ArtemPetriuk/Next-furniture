"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { OrderStatus } from "@prisma/client";
import {
  ChevronDown,
  ChevronUp,
  Package,
  Wrench,
  Receipt,
  Truck,
  Undo2,
} from "lucide-react";
import { OrderHistorySkeleton } from "./OrderHistorySkeleton";
import { cn } from "@/lib/utils";
import {
  OrderLine,
  OrderSummary,
  formatPLN,
  formatSignedPLN,
  parseOrderSummary,
  deliveryRow,
  pluralizeProducts,
} from "@/lib/order-summary";
import {
  RETURN_STATUS,
  isReturnWindowOpen,
  parseReturnItems,
  returnDeadline,
  returnableLines,
} from "@/lib/returns";
import { OrderReturn, OrderWithReturns, ReturnDialog } from "./return-dialog";

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: { label: "W TOKU", className: "bg-orange-100 text-orange-600" },
  SUCCEEDED: { label: "OPŁACONE", className: "bg-green-100 text-green-600" },
  DELIVERED: { label: "DOSTARCZONE", className: "bg-teal-100 text-teal-700" },
  CANCELLED: { label: "ANULOWANE", className: "bg-red-100 text-red-600" },
};

// Скільки останніх замовлень показувати до натискання «Pokaż całą historię»
const INITIAL_VISIBLE_ORDERS = 3;

const formatOrderDate =(value: Date | string) => {
  const date = new Date(value);
  return {
    date: date.toLocaleDateString("pl-PL", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    time: date.toLocaleTimeString("pl-PL", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
};

export const OrderHistory = () => {
  const [orders, setOrders] = useState<OrderWithReturns[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch orders");
      setOrders(await res.json());
    } catch (error) {
      console.error(error);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  if (isLoading) {
    return <OrderHistorySkeleton />;
  }

  if (hasError) {
    return (
      <div className="rounded-3xl border border-red-100 bg-red-50/50 py-12 text-center text-sm text-red-600">
        Nie udało się wczytać historii zamówień. Spróbuj odświeżyć stronę.
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-gray-200 bg-gray-50/50 py-16 text-center">
        <p className="text-gray-400">
          Jeszcze nie złożyłeś żadnego zamówienia 🛒
        </p>
      </div>
    );
  }

  const hiddenCount = orders.length - INITIAL_VISIBLE_ORDERS;
  const visibleOrders = showAll
    ? orders
    : orders.slice(0, INITIAL_VISIBLE_ORDERS);

  const toggleShowAll = () => {
    if (showAll) {
      // Після згортання повертаємо на початок історії, а не лишаємо внизу сторінки
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setShowAll((value) => !value);
  };

  return (
    <div ref={listRef} className="scroll-mt-24 space-y-6">
      {visibleOrders.map((order) => (
        <OrderCard key={order.id} order={order} onChanged={fetchOrders} />
      ))}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={toggleShowAll}
          aria-expanded={showAll}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white py-4 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:border-gray-300 hover:bg-gray-50"
        >
          {showAll ? (
            <>
              Zwiń historię
              <ChevronUp size={18} />
            </>
          ) : (
            <>
              Pokaż całą historię zamówień
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                +{hiddenCount}
              </span>
              <ChevronDown size={18} />
            </>
          )}
        </button>
      )}
    </div>
  );
};

const OrderCard: React.FC<{
  order: OrderWithReturns;
  onChanged: () => void;
}> = ({ order, onChanged }) => {
  const summary = parseOrderSummary(order);
  const [returnOpen, setReturnOpen] = useState(false);
  const { date, time } = formatOrderDate(order.createdAt);
  const status = STATUS_META[order.status] ?? {
    label: order.status,
    className: "bg-gray-100 text-gray-600",
  };

  return (
    <article className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow-md">
      {/* Nagłówek */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/50 px-6 py-4">
        <div>
          <h3 className="text-base font-bold text-gray-800">
            Zamówienie #{order.id}
          </h3>
          <p className="mt-0.5 text-sm font-medium text-gray-500">
            {date} <span className="mx-1">•</span> {time}
            <span className="mx-1">•</span>
            {pluralizeProducts(summary.unitsCount)}
          </p>
        </div>
        <span
          className={cn(
            "rounded-xl px-3 py-1.5 text-xs font-bold uppercase tracking-wider",
            status.className,
          )}
        >
          {status.label}
        </span>
      </header>

      {/* Pozycje */}
      <ul className="divide-y divide-gray-100 px-6">
        {summary.lines.map((line) => (
          <OrderLineRow key={line.key} line={line} />
        ))}

        {summary.charges
          .filter((c) => c.code === "MONTAGE")
          .map((charge, i) => (
            <li key={`montage-${i}`} className="flex items-center gap-4 py-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Wrench size={24} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-gray-800">{charge.name}</p>
                <p className="text-sm text-gray-500">
                  Profesjonalny montaż na miejscu · usługa do całego zamówienia
                </p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums text-gray-800">
                {formatPLN(charge.amount)}
              </p>
            </li>
          ))}
      </ul>

      <OrderTotals summary={summary} />

      {order.returns.length > 0 && (
        <ul className="space-y-3 border-t border-gray-100 px-6 py-4">
          {order.returns.map((ret) => (
            <ReturnRow key={ret.id} ret={ret} />
          ))}
        </ul>
      )}

      <ReturnFooter order={order} onOpen={() => setReturnOpen(true)} />

      {order.status === "DELIVERED" && (
        <ReturnDialog
          order={order}
          open={returnOpen}
          onOpenChange={setReturnOpen}
          onCreated={onChanged}
        />
      )}
    </article>
  );
};

const shortDate = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
});

/** Кнопка повернення для доставленого замовлення (або дата, коли термін минув). */
const ReturnFooter: React.FC<{
  order: OrderWithReturns;
  onOpen: () => void;
}> = ({ order, onOpen }) => {
  if (order.status !== "DELIVERED") return null;
  const deadline = returnDeadline(order);
  const hasReturnable = returnableLines(order, order.returns).some(
    (line) => line.remaining > 0,
  );
  if (!deadline || !hasReturnable) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-6 py-4">
      {isReturnWindowOpen(order) ? (
        <>
          <p className="text-sm text-gray-500">
            Możesz zwrócić produkty do {shortDate.format(deadline)}
          </p>
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Undo2 size={16} />
            Zwróć produkty
          </button>
        </>
      ) : (
        <p className="text-sm text-gray-400">
          Termin zwrotu minął {shortDate.format(deadline)}
        </p>
      )}
    </div>
  );
};

const ReturnRow: React.FC<{ ret: OrderReturn }> = ({ ret }) => {
  const meta = RETURN_STATUS[ret.status];
  const items = parseReturnItems(ret.items);

  return (
    <li className="rounded-2xl bg-gray-50 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold text-gray-800">
          <Undo2 size={16} className="text-gray-400" />
          Zwrot #{ret.id}
          <span
            className={cn(
              "rounded-lg px-2 py-0.5 text-xs font-bold",
              meta.badge,
            )}
          >
            {meta.label}
          </span>
        </p>
        <p className="font-semibold tabular-nums text-gray-800">
          {formatPLN(ret.amount)}
        </p>
      </div>
      <p className="mt-1 text-gray-600">
        {items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
        {ret.deliveryRefund > 0 && " + koszt dostawy"}
      </p>
      {ret.status === "REJECTED" && ret.adminNote ? (
        <p className="mt-1 text-red-600">Powód: {ret.adminNote}</p>
      ) : (
        meta.hint && <p className="mt-1 text-gray-500">{meta.hint}</p>
      )}
    </li>
  );
};

const OrderLineRow: React.FC<{ line: OrderLine }> = ({ line }) => {
  const hasAdditions = line.additions.length > 0;

  return (
    <li className="flex items-center gap-4 py-4">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-100">
        {line.imageUrl ? (
          <img
            src={line.imageUrl}
            alt={line.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-300">
            <Package size={24} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-base font-bold text-gray-800">{line.name}</p>

        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-gray-500">
          {line.variant ?? "Standard"}
          {line.color && (
            <>
              {", "}
              <span
                className="inline-block h-3 w-3 rounded-full border border-gray-200"
                style={{ backgroundColor: line.color.hex }}
              />
              {line.color.name}
            </>
          )}
        </p>

        {hasAdditions && (
          <dl className="mt-2 space-y-0.5 text-sm text-gray-500">
            <div className="flex justify-between gap-4">
              <dt>Cena wariantu</dt>
              <dd className="tabular-nums">{formatPLN(line.basePrice)}</dd>
            </div>
            {line.additions.map((a, i) => (
              <div key={i} className="flex justify-between gap-4">
                <dt className="min-w-0 truncate">+ {a.name}</dt>
                <dd className="shrink-0 tabular-nums">{formatSignedPLN(a.price)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="shrink-0 text-right">
        <p className="font-semibold tabular-nums text-gray-800">
          {formatPLN(line.lineTotal)}
        </p>
        <p className="mt-0.5 text-sm tabular-nums text-gray-500">
          {line.quantity} × {formatPLN(line.unitPrice)}
        </p>
      </div>
    </li>
  );
};

const OrderTotals: React.FC<{ summary: OrderSummary }> = ({ summary }) => (
  <dl className="space-y-1.5 border-t border-gray-100 bg-gray-50/60 px-6 py-4 text-sm">
    <div className="flex justify-between text-gray-600">
      <dt>Produkty ({summary.unitsCount} szt.)</dt>
      <dd className="tabular-nums">{formatPLN(summary.itemsSubtotal)}</dd>
    </div>
    {summary.charges.map((charge, i) => (
      <div key={i} className="flex justify-between text-gray-600">
        <dt className="flex items-center gap-1.5">
          {charge.code === "MONTAGE" && <Wrench size={14} />}
          {charge.name}
        </dt>
        <dd className="tabular-nums">{formatSignedPLN(charge.amount)}</dd>
      </div>
    ))}
    <div className="flex justify-between text-gray-600">
      <dt className="flex items-center gap-1.5">
        <Truck size={14} />
        {deliveryRow(summary).label}
      </dt>
      <dd
        className={cn(
          "tabular-nums",
          deliveryRow(summary).free && "font-semibold text-emerald-600",
        )}
      >
        {deliveryRow(summary).value}
      </dd>
    </div>
    <div className="flex items-center justify-between border-t border-dashed border-gray-200 pt-2 text-base">
      <dt className="flex items-center gap-1.5 font-semibold text-gray-900">
        <Receipt size={16} /> Razem
      </dt>
      <dd className="font-bold tabular-nums text-gray-900">
        {formatPLN(summary.total)}
      </dd>
    </div>
  </dl>
);
