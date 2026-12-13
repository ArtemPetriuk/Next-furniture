import type { ReturnStatus } from "@prisma/client";
import { deliveryPrice } from "./delivery";
import { OrderLine, parseOrderItems, parseOrderSummary } from "./order-summary";

/**
 * Повернення товару (odstąpienie od umowy, art. 27 ustawy o prawach
 * konsumenta): 14 днів від доставки, гроші за товар, доставку — до вартості
 * найдешевшої звичайної — лише коли повертається все замовлення. Монтаж не
 * повертається (регламент). Чисті функції: їх використовують і сервер, і UI.
 */

export const RETURN_WINDOW_DAYS = 14;

export const RETURN_REASONS = [
  "Rezygnacja bez podania przyczyny",
  "Mebel nie pasuje do wnętrza",
  "Inny kolor lub rozmiar, niż oczekiwano",
  "Znalazłem lepszą ofertę",
  "Inny powód",
] as const;

export const RETURN_COMMENT_MAX = 1000;

/** Назви й кольори статусів повернення — для профілю й адмінки. */
export const RETURN_STATUS: Record<
  ReturnStatus,
  { label: string; badge: string; dot: string; hint: string }
> = {
  REQUESTED: {
    label: "Zgłoszony",
    badge: "bg-orange-50 text-orange-700",
    dot: "bg-orange-500",
    hint: "Sprawdzimy zgłoszenie i odpiszemy e-mailem.",
  },
  ACCEPTED: {
    label: "Przyjęty",
    badge: "bg-blue-50 text-blue-700",
    dot: "bg-blue-500",
    hint: "Odeślij meble — po ich odbiorze zwrócimy pieniądze.",
  },
  RECEIVED: {
    label: "Meble odebrane",
    badge: "bg-violet-50 text-violet-700",
    dot: "bg-violet-500",
    hint: "Zwracamy pieniądze na Twoją kartę.",
  },
  REFUNDED: {
    label: "Pieniądze zwrócone",
    badge: "bg-green-50 text-green-700",
    dot: "bg-green-500",
    hint: "Środki wrócą na kartę w ciągu kilku dni roboczych.",
  },
  REJECTED: {
    label: "Odrzucony",
    badge: "bg-red-50 text-red-700",
    dot: "bg-red-500",
    hint: "",
  },
};

export const RETURN_STATUSES = Object.keys(RETURN_STATUS) as ReturnStatus[];

/** Повернення, що ще «тримають» товар (усі, крім відхилених). */
export const isActiveReturn = (status: ReturnStatus) => status !== "REJECTED";

/** Позиція повернення в `ReturnRequest.items`. */
export type ReturnItem = {
  lineIndex: number;
  productItemId: number | null;
  name: string;
  imageUrl: string | null;
  variant: string | null;
  unitPrice: number;
  quantity: number;
};

export const parseReturnItems = (raw: unknown): ReturnItem[] =>
  parseOrderItems(raw).filter(
    (item): item is ReturnItem =>
      item && typeof item === "object" && Number.isInteger(item.lineIndex),
  );

type OrderForReturn = {
  status: string;
  deliveredAt: Date | string | null;
  items: unknown;
  totalAmount: number;
};

type ExistingReturn = { status: ReturnStatus; items: unknown };

/** До якого моменту можна оформити повернення (null — замовлення ще не доставлене). */
export const returnDeadline = (order: Pick<OrderForReturn, "deliveredAt">) => {
  if (!order.deliveredAt) return null;
  const deadline = new Date(order.deliveredAt);
  deadline.setDate(deadline.getDate() + RETURN_WINDOW_DAYS);
  return deadline;
};

export const isReturnWindowOpen = (
  order: Pick<OrderForReturn, "status" | "deliveredAt">,
  now = new Date(),
) => {
  const deadline = returnDeadline(order);
  return order.status === "DELIVERED" && deadline !== null && now <= deadline;
};

export type ReturnableLine = OrderLine & {
  /** Скільки штук ще можна повернути */
  remaining: number;
};

/** Позиції замовлення з кількістю, яку ще не повернули і не заявили. */
export const returnableLines = (
  order: OrderForReturn,
  returns: ExistingReturn[],
): ReturnableLine[] => {
  const taken = new Map<number, number>();
  for (const ret of returns) {
    if (!isActiveReturn(ret.status)) continue;
    for (const item of parseReturnItems(ret.items)) {
      taken.set(
        item.lineIndex,
        (taken.get(item.lineIndex) ?? 0) + item.quantity,
      );
    }
  }

  return parseOrderSummary(order).lines.map((line) => ({
    ...line,
    remaining: Math.max(0, line.quantity - (taken.get(line.lineIndex) ?? 0)),
  }));
};

export type ReturnSelection = { lineIndex: number; quantity: number }[];

export type ReturnQuote = {
  items: ReturnItem[];
  itemsAmount: number;
  deliveryRefund: number;
  amount: number;
  /** Після цього повернення в замовленні не лишиться жодного товару */
  isFullReturn: boolean;
};

/**
 * Рахує суму повернення для вибраних позицій. Кидає помилку з текстом для
 * клієнта, якщо вибір неможливий (немає такої позиції, забагато штук).
 */
export const quoteReturn = (
  order: OrderForReturn,
  returns: ExistingReturn[],
  selection: ReturnSelection,
): ReturnQuote => {
  const lines = returnableLines(order, returns);
  const items: ReturnItem[] = [];

  for (const { lineIndex, quantity } of selection) {
    if (!Number.isInteger(quantity) || quantity <= 0) continue;
    const line = lines.find((l) => l.lineIndex === lineIndex);
    if (!line) throw new ReturnError("Nie znaleziono produktu w zamówieniu");
    if (quantity > line.remaining) {
      throw new ReturnError(
        `${line.name}: można zwrócić najwyżej ${line.remaining} szt.`,
      );
    }
    items.push({
      lineIndex,
      productItemId: line.productItemId,
      name: line.name,
      imageUrl: line.imageUrl,
      variant: line.variant,
      unitPrice: line.unitPrice,
      quantity,
    });
  }

  if (items.length === 0) {
    throw new ReturnError("Wybierz co najmniej jeden produkt do zwrotu");
  }

  const itemsAmount = items.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0,
  );
  const isFullReturn = lines.every(
    (line) =>
      line.remaining ===
      (items.find((i) => i.lineIndex === line.lineIndex)?.quantity ?? 0),
  );

  // Доставку повертаємо до вартості найдешевшої звичайної (кур'єр) для цього замовлення
  const summary = parseOrderSummary(order);
  const deliveryRefund =
    isFullReturn && summary.delivery
      ? Math.min(
          summary.delivery.amount,
          deliveryPrice("COURIER", summary.itemsSubtotal),
        )
      : 0;

  return {
    items,
    itemsAmount,
    deliveryRefund,
    amount: itemsAmount + deliveryRefund,
    isFullReturn,
  };
};

/** Помилка, текст якої можна показати клієнтові. */
export class ReturnError extends Error {}
