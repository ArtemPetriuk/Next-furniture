import type { OrderStatus } from "@prisma/client";

/** Назви й кольори статусів замовлення — одні й ті самі в адмінці й у чаті. */
export const ORDER_STATUS: Record<
  OrderStatus,
  { label: string; badge: string; dot: string; select: string }
> = {
  PENDING: {
    label: "W toku",
    badge: "bg-orange-50 text-orange-700",
    dot: "bg-orange-500",
    select:
      "border-orange-200 bg-orange-50 text-orange-700 focus-visible:ring-orange-200",
  },
  SUCCEEDED: {
    label: "Opłacone",
    badge: "bg-green-50 text-green-700",
    dot: "bg-green-500",
    select:
      "border-green-200 bg-green-50 text-green-700 focus-visible:ring-green-200",
  },
  DELIVERED: {
    label: "Dostarczone",
    badge: "bg-teal-50 text-teal-700",
    dot: "bg-teal-500",
    select:
      "border-teal-200 bg-teal-50 text-teal-700 focus-visible:ring-teal-200",
  },
  CANCELLED: {
    label: "Anulowane",
    badge: "bg-red-50 text-red-700",
    dot: "bg-red-500",
    select: "border-red-200 bg-red-50 text-red-700 focus-visible:ring-red-200",
  },
};

export const ORDER_STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[];

/** Статуси, у яких гроші за замовлення вже отримано. */
export const PAID_STATUSES: OrderStatus[] = ["SUCCEEDED", "DELIVERED"];

export const parseOrderStatus = (value: unknown): OrderStatus | null =>
  ORDER_STATUSES.includes(value as OrderStatus) ? (value as OrderStatus) : null;
