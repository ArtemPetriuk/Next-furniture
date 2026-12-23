"use client";

/* eslint-disable @next/next/no-img-element -- мініатюри зі знімка замовлення, як в історії */
import React, { useMemo, useState } from "react";
import { ChevronDown, Minus, Package, Plus, X } from "lucide-react";
import { toast } from "react-hot-toast";
import type { Order, ReturnStatus } from "@prisma/client";
import { createReturn } from "@/app/actions/returns";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPLN } from "@/lib/order-summary";
import {
  RETURN_COMMENT_MAX,
  RETURN_REASONS,
  quoteReturn,
  returnDeadline,
  returnableLines,
} from "@/lib/returns";

/** Повернення, як їх віддає GET /api/orders */
export type OrderReturn = {
  id: number;
  status: ReturnStatus;
  amount: number;
  deliveryRefund: number;
  items: unknown;
  adminNote: string | null;
  createdAt: string;
};

export type OrderWithReturns = Order & { returns: OrderReturn[] };

const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
});

interface Props {
  order: OrderWithReturns;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

/** Форма повернення: клієнт вибирає товари й кількість, бачить суму до повернення. */
export const ReturnDialog: React.FC<Props> = ({
  order,
  open,
  onOpenChange,
  onCreated,
}) => {
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const lines = useMemo(() => returnableLines(order, order.returns), [order]);
  const selection = Object.entries(quantities)
    .map(([lineIndex, quantity]) => ({
      lineIndex: Number(lineIndex),
      quantity,
    }))
    .filter((s) => s.quantity > 0);
  const selectedCount = selection.reduce((sum, s) => sum + s.quantity, 0);

  let quote: ReturnType<typeof quoteReturn> | null = null;
  try {
    quote = selection.length
      ? quoteReturn(order, order.returns, selection)
      : null;
  } catch {
    quote = null;
  }

  const deadline = returnDeadline(order);

  const setQuantity = (lineIndex: number, value: number, max: number) =>
    setQuantities((prev) => ({
      ...prev,
      [lineIndex]: Math.min(max, Math.max(0, value)),
    }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCount === 0 || !quote) return;
    setSubmitting(true);
    const result = await createReturn({
      orderId: order.id,
      items: selection,
      reason,
      comment,
    });
    setSubmitting(false);

    if (result.success) {
      toast.success("Zgłoszenie zwrotu wysłane");
      setQuantities({});
      setComment("");
      onOpenChange(false);
      onCreated();
    } else {
      toast.error(result.message ?? "Nie udało się zgłosić zwrotu");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl bg-white p-6 sm:p-8"
      >
        {/* Хрестик у тому ж flex-рядку, що й заголовок: центр на висоті першого рядка */}
        <div className="flex items-start justify-between gap-4">
          <DialogTitle className="text-xl font-bold leading-8">
            Zwrot produktów · zamówienie #{order.id}
          </DialogTitle>
          <DialogClose
            aria-label="Zamknij"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <X size={18} />
          </DialogClose>
        </div>
        <DialogDescription className="-mt-2 text-sm text-gray-500">
          {deadline && (
            <>Zwrot możesz zgłosić do {dateFormat.format(deadline)}. </>
          )}
          Wybierz produkty i liczbę sztuk. Koszt odesłania mebli ponosi klient.
        </DialogDescription>

        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
            {lines.map((line) => {
              const value = quantities[line.lineIndex] ?? 0;
              const disabled = line.remaining === 0;
              return (
                <li
                  key={line.key}
                  className={cn(
                    "flex items-center gap-3 p-3",
                    disabled && "opacity-50",
                  )}
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                    {line.imageUrl ? (
                      <img
                        src={line.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-gray-300">
                        <Package size={20} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-800">
                      {line.name}
                    </p>
                    <p className="text-sm text-gray-500">
                      {formatPLN(line.unitPrice)} / szt.
                      {disabled
                        ? " · już zgłoszone do zwrotu"
                        : line.remaining < line.quantity &&
                          ` · do zwrotu ${line.remaining} z ${line.quantity}`}
                    </p>
                  </div>
                  {!disabled && (
                    <div
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-gray-50 p-1"
                      role="group"
                      aria-label={`Liczba sztuk: ${line.name}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity(line.lineIndex, value - 1, line.remaining)
                        }
                        disabled={value === 0}
                        aria-label="Mniej"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 hover:bg-white disabled:opacity-30"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center font-bold tabular-nums">
                        {value}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity(line.lineIndex, value + 1, line.remaining)
                        }
                        disabled={value >= line.remaining}
                        aria-label="Więcej"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 hover:bg-white disabled:opacity-30"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
            Powód zwrotu
            <div className="relative">
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-gray-200 bg-white pl-3 pr-11 font-normal text-gray-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={18}
                aria-hidden
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
            Komentarz (opcjonalnie)
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={RETURN_COMMENT_MAX}
              rows={3}
              placeholder="Dodatkowe informacje dotyczące zwrotu"
              className="resize-none rounded-xl border border-gray-200 px-3 py-2 font-normal text-gray-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>

          <dl className="space-y-1 rounded-2xl bg-gray-50 p-4 text-sm">
            <div className="flex justify-between text-gray-600">
              <dt>Produkty</dt>
              <dd className="tabular-nums">
                {formatPLN(quote?.itemsAmount ?? 0)}
              </dd>
            </div>
            {quote && quote.deliveryRefund > 0 && (
              <div className="flex justify-between text-gray-600">
                <dt>Zwrot kosztu dostawy</dt>
                <dd className="tabular-nums">
                  {formatPLN(quote.deliveryRefund)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-dashed border-gray-200 pt-2 text-base font-bold text-gray-900">
              <dt>Do zwrotu</dt>
              <dd className="tabular-nums">{formatPLN(quote?.amount ?? 0)}</dd>
            </div>
            <p className="pt-1 text-xs text-gray-500">
              Pieniądze wrócą tą samą metodą płatności po odebraniu przez nas
              mebli. Usługa montażu nie podlega zwrotowi.
            </p>
          </dl>

          <Button
            type="submit"
            disabled={selectedCount === 0 || !quote || submitting}
            loading={submitting}
            className="h-12 rounded-xl text-base font-bold"
          >
            Zgłoś zwrot
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
