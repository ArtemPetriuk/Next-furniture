"use client";

import React from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DELIVERY_OPTIONS, deliveryPrice } from "@/lib/delivery";
import { ROOMS } from "@/lib/furniture-types";
import { formatPLN } from "@/lib/order-summary";
import { CardShell, Thumb } from "./chat-cards";
import {
  activeLines,
  setTotal,
  useFurnitureSetStore,
  type ChatSetLine,
} from "./furniture-set-store";

const SetLineRow: React.FC<{
  line: ChatSetLine;
  editable: boolean;
  onColor: (colorId: number) => void;
  onToggle: () => void;
}> = ({ line, editable, onColor, onToggle }) => {
  const color = line.colors.find((c) => c.colorId === line.colorId);

  return (
    <li className="flex items-center gap-3 p-2.5">
      <div className={cn("shrink-0", line.removed && "opacity-40 grayscale")}>
        <Thumb
          src={color?.imageUrl ?? line.imageUrl}
          alt={line.name}
          className="h-16 w-16"
        />
      </div>
      <div className={cn("min-w-0 flex-1", line.removed && "opacity-50")}>
        <Link
          href={`/product/${line.productId}`}
          className={cn(
            "line-clamp-1 text-sm font-semibold text-gray-900 hover:text-primary",
            line.removed && "line-through",
          )}
        >
          {line.name}
        </Link>
        <p className="line-clamp-1 text-[11px] text-gray-500">
          {[
            line.variant !== "Standard" && line.variant,
            color?.name,
            line.quantity > 1 &&
              `${line.quantity} × ${formatPLN(line.unitPrice)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-primary">
            {formatPLN(line.unitPrice * line.quantity)}
          </span>
          {editable && !line.removed && line.colors.length > 1 && (
            <span className="flex" role="group" aria-label={`Kolor: ${line.name}`}>
              {line.colors.map((c) => (
                <button
                  key={c.colorId}
                  type="button"
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={c.colorId === line.colorId}
                  onClick={() => onColor(c.colorId)}
                  className="flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span
                    className={cn(
                      "h-4 w-4 rounded-full ring-1 ring-black/15",
                      c.colorId === line.colorId &&
                        "ring-2 ring-primary ring-offset-2",
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                </button>
              ))}
            </span>
          )}
        </div>
      </div>
      {editable && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={
            line.removed
              ? `Przywróć do zestawu: ${line.name}`
              : `Usuń z zestawu: ${line.name}`
          }
          className="shrink-0 rounded-full p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {line.removed ? <Plus size={16} /> : <X size={16} />}
        </button>
      )}
    </li>
  );
};

/** Комплект меблів під бюджет: кольори й склад можна змінити просто в картці */
export const FurnitureSetCard: React.FC<{ setId: string }> = ({ setId }) => {
  const furnitureSet = useFurnitureSetStore((s) => s.sets[setId]);
  const selectColor = useFurnitureSetStore((s) => s.selectColor);
  const toggleLine = useFurnitureSetStore((s) => s.toggleLine);
  const addToCart = useFurnitureSetStore((s) => s.addToCart);
  if (!furnitureSet) return null;

  const { room, budget, lines, missing, status, error } = furnitureSet;
  const total = setTotal(furnitureSet);
  const pieces = activeLines(furnitureSet).reduce((n, l) => n + l.quantity, 0);
  const left = budget - total;
  const delivery = deliveryPrice("COURIER", total);

  return (
    <CardShell>
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
        <span className="text-sm font-bold text-gray-900">
          {room ? `Zestaw: ${ROOMS[room]}` : "Zestaw mebli"}
        </span>
        <span className="shrink-0 text-xs text-gray-500">
          budżet {formatPLN(budget)}
        </span>
      </div>

      <ul className="divide-y divide-gray-100">
        {lines.map((line) => (
          <SetLineRow
            key={line.productId}
            line={line}
            // Те, що вже в кошику, змінюють у кошику
            editable={status === "idle" && line.addedQuantity === 0}
            onColor={(colorId) => selectColor(setId, line.productId, colorId)}
            onToggle={() => toggleLine(setId, line.productId)}
          />
        ))}
      </ul>

      {missing.length > 0 && (
        <p className="border-t border-gray-100 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          Nie zmieściło się w budżecie:{" "}
          {missing
            .map(({ label, quantity, cheapest }) =>
              cheapest === null
                ? `${label} (brak w magazynie)`
                : `${label}${quantity > 1 ? ` × ${quantity}` : ""} (od ${formatPLN(cheapest)})`,
            )
            .join(", ")}
        </p>
      )}

      <div className="space-y-2 border-t border-gray-100 bg-gray-50/60 p-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-gray-600">Razem</span>
          <b className="text-lg text-gray-900">{formatPLN(total)}</b>
        </div>
        <div className="flex justify-between gap-2 text-[11px] text-gray-500">
          <span>
            {DELIVERY_OPTIONS.COURIER.label}:{" "}
            {delivery === 0 ? "gratis" : formatPLN(delivery)}
          </span>
          {left > 0 && <span>Zostaje {formatPLN(left)}</span>}
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {error}
          </p>
        )}

        {status === "added" ? (
          <Link
            href="/checkout"
            className="block rounded-xl bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            ✓ W koszyku. Przejdź do kasy →
          </Link>
        ) : (
          <button
            type="button"
            disabled={status === "adding" || pieces === 0}
            onClick={() => addToCart(setId)}
            className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {status === "adding"
              ? "Dodaję do koszyka…"
              : `Dodaj wszystko do koszyka (${pieces})`}
          </button>
        )}
      </div>
    </CardShell>
  );
};
