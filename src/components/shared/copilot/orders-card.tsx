"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AssistantOrder } from "@/lib/assistant-orders";
import { ORDER_STATUS } from "@/lib/order-status-ui";
import {
  formatPLN,
  parseOrderSummary,
  pluralizeProducts,
} from "@/lib/order-summary";
import { RETURN_STATUS } from "@/lib/returns";
import { CardShell, Thumb } from "./chat-cards";

const MAX_THUMBS = 3;

const shortDate = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const StatusBadge: React.FC<{ label: string; badge: string }> = ({
  label,
  badge,
}) => (
  <span
    className={cn(
      "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
      badge,
    )}
  >
    {label}
  </span>
);

const OrderRow: React.FC<{ order: AssistantOrder }> = ({ order }) => {
  const { lines, unitsCount, total } = parseOrderSummary(order);

  return (
    <li className="space-y-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">
          Zamówienie #{order.id}
        </p>
        <StatusBadge {...ORDER_STATUS[order.status]} />
      </div>

      <div className="flex items-center gap-2">
        {lines.slice(0, MAX_THUMBS).map((line) => (
          <Thumb
            key={line.key}
            src={line.imageUrl ?? undefined}
            alt={line.name}
            className="h-11 w-11"
          />
        ))}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-gray-700">
            {lines.map((line) => line.name).join(", ")}
          </p>
          <p className="text-[11px] text-gray-500">
            {shortDate.format(new Date(order.createdAt))} ·{" "}
            {pluralizeProducts(unitsCount)}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold text-gray-900">
          {formatPLN(total)}
        </span>
      </div>

      {order.returns.map((ret) => (
        <div
          key={ret.id}
          className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-600"
        >
          <span>
            Zwrot #{ret.id} · {formatPLN(ret.amount)}
          </span>
          <StatusBadge {...RETURN_STATUS[ret.status]} />
        </div>
      ))}
    </li>
  );
};

/** Замовлення й повернення залогіненого покупця (результат showOrders) */
export const OrdersCard: React.FC<{ orders: AssistantOrder[] }> = ({
  orders,
}) => (
  <CardShell>
    <ul className="divide-y divide-gray-100">
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} />
      ))}
    </ul>
    <div className="border-t border-gray-100 bg-gray-50/60 px-3 py-2 text-right">
      <Link
        href="/profile"
        className="text-xs font-semibold text-primary hover:underline"
      >
        Wszystkie zamówienia w profilu →
      </Link>
    </div>
  </CardShell>
);
