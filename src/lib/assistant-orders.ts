import type { OrderStatus, ReturnStatus } from "@prisma/client";
import { DELIVERY_OPTIONS } from "./delivery";
import { ORDER_STATUS } from "./order-status-ui";
import { formatPLN, parseOrderSummary } from "./order-summary";
import {
  RETURN_STATUS,
  isReturnWindowOpen,
  parseReturnItems,
  returnDeadline,
  returnableLines,
} from "./returns";

/**
 * Замовлення очима AI-асистента. Моделі віддаємо готові пояснення й дати, щоб
 * вона нічого не рахувала й не вигадувала, і не віддаємо адреси, телефону,
 * e-maila та коментаря: для відповіді про статус вони не потрібні.
 */

/** Поля, які потрібні з GET /api/orders (дати приходять рядками) */
export type AssistantOrder = {
  id: number;
  status: OrderStatus;
  createdAt: Date | string;
  deliveredAt: Date | string | null;
  items: unknown;
  totalAmount: number;
  returns: {
    id: number;
    status: ReturnStatus;
    amount: number;
    items: unknown;
    adminNote: string | null;
    createdAt: Date | string;
  }[];
};

/** Скільки замовлень показуємо в чаті за раз; решта — у профілі */
export const MAX_CHAT_ORDERS = 3;

const formatDate = (value: Date | string) =>
  new Date(value).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/** Найновіші замовлення за запитом. Список очікуємо від нових до старих. */
export function selectOrders<T extends AssistantOrder>(
  orders: T[],
  { orderId, onlyReturns }: { orderId?: number; onlyReturns?: boolean } = {},
): { shown: T[]; hidden: number } {
  const matching = orders.filter(
    (order) =>
      (!orderId || order.id === orderId) &&
      (!onlyReturns || order.returns.length > 0),
  );
  const shown = matching.slice(0, MAX_CHAT_ORDERS);
  return { shown, hidden: matching.length - shown.length };
}

const describeStatus = (order: AssistantOrder) => {
  const { delivery } = parseOrderSummary(order);
  switch (order.status) {
    case "PENDING":
      return "Not paid yet. The payment link is in the order e-mail. If it is not paid in time, the order is cancelled automatically.";
    case "SUCCEEDED":
      if (delivery?.method === "PICKUP") {
        return "Paid, being prepared. The shop will phone the customer when the furniture is ready for pickup in the showroom.";
      }
      return `Paid, being prepared, not delivered yet. The shop arranges the exact delivery day by phone.${
        delivery?.method
          ? ` Delivery: ${DELIVERY_OPTIONS[delivery.method].description}.`
          : ""
      }`;
    case "DELIVERED":
      return "Delivered to the customer.";
    case "CANCELLED":
      return "Cancelled (not paid in time or cancelled by the shop).";
  }
};

const describeReturnOption = (order: AssistantOrder, now: Date) => {
  const deadline = returnDeadline(order);
  if (order.status !== "DELIVERED" || !deadline) return undefined;
  if (!isReturnWindowOpen(order, now)) {
    return `The return period ended on ${formatDate(deadline)}.`;
  }
  return returnableLines(order, order.returns).some((l) => l.remaining > 0)
    ? `Can be returned until ${formatDate(deadline)}, in the profile ("Zwróć produkty").`
    : "All products are already in a return.";
};

export const toAiOrder = (order: AssistantOrder, now = new Date()) => {
  const summary = parseOrderSummary(order);
  return {
    orderId: order.id,
    placedOn: formatDate(order.createdAt),
    status: ORDER_STATUS[order.status].label,
    statusMeaning: describeStatus(order),
    deliveredOn: order.deliveredAt ? formatDate(order.deliveredAt) : undefined,
    products: summary.lines.map((line) =>
      [`${line.quantity} × ${line.name}`, line.variant, line.color?.name]
        .filter(Boolean)
        .join(", "),
    ),
    deliveryMethod: summary.delivery?.name,
    assembly: summary.hasMontage,
    total: formatPLN(summary.total),
    returnOption: describeReturnOption(order, now),
    returns: order.returns.map((ret) => ({
      returnId: ret.id,
      requestedOn: formatDate(ret.createdAt),
      status: RETURN_STATUS[ret.status].label,
      statusMeaning:
        ret.status === "REJECTED"
          ? `Rejected by the shop. Reason: ${ret.adminNote || "not given"}`
          : RETURN_STATUS[ret.status].hint,
      products: parseReturnItems(ret.items).map(
        (item) => `${item.quantity} × ${item.name}`,
      ),
      refundAmount: formatPLN(ret.amount),
    })),
  };
};
