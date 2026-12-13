import { Order, OrderStatus } from "@prisma/client";
import prisma from "@prisma/prisma-client";
import { parseOrderItems } from "./order-summary";
import { OutOfStockError } from "./stock";

/**
 * Скільки діє посилання на оплату. Доки воно діє, товар зарезервовано
 * за замовленням; потім Stripe надсилає checkout.session.expired і товар
 * повертається на склад. Stripe дозволяє від 30 хв до 24 год.
 */
export const PAYMENT_WINDOW_MINUTES = 30;

/**
 * Зміна статусу замовлення разом зі складом.
 *
 * Товар списується зі складу вже при створенні замовлення (POST /api/orders),
 * тому:
 *  - перехід у CANCELLED повертає товар на склад;
 *  - перехід із CANCELLED назад (адмін передумав або оплата прийшла вже після
 *    скасування) списує його знову.
 * Між PENDING, SUCCEEDED і DELIVERED склад не змінюється. DELIVERED ставить
 * дату доставки, від якої рахуються 14 днів на повернення.
 */

type StockLine = {
  productItemId: number;
  productName: string;
  quantity: number;
};

/** Скільки одиниць кожного варіанту товару тримає замовлення (послуги пропускаємо). */
export const orderStockLines = (items: unknown): StockLine[] => {
  const byItem = new Map<number, StockLine>();

  for (const line of parseOrderItems(items)) {
    if (!line || typeof line !== "object" || line.kind === "service") continue;

    const productItemId = Number(line.productItem?.id);
    const quantity = Math.floor(Number(line.quantity) || 0);
    if (
      !Number.isInteger(productItemId) ||
      productItemId <= 0 ||
      quantity <= 0
    ) {
      continue;
    }

    const entry = byItem.get(productItemId);
    if (entry) {
      entry.quantity += quantity;
    } else {
      byItem.set(productItemId, {
        productItemId,
        productName: String(line.productItem?.product?.name ?? "Produkt"),
        quantity,
      });
    }
  }

  return Array.from(byItem.values());
};

type ChangeOptions = {
  /** Міняти лише з цих статусів (напр. протерміновану сесію — лише з PENDING). */
  onlyFrom?: OrderStatus[];
  /**
   * Гроші вже отримано: відновлюємо скасоване замовлення, навіть якщо
   * залишку бракує (склад тоді піде в мінус, і це видно в адмінці).
   */
  force?: boolean;
};

export type ChangeOrderStatusResult = {
  /** false — статус уже був таким, не підходив під onlyFrom або його щойно змінив хтось інший. */
  changed: boolean;
  from: OrderStatus;
  order: Order;
};

/**
 * Повертає null, якщо замовлення немає.
 * Кидає OutOfStockError, якщо скасоване замовлення не можна відновити через склад.
 */
export async function changeOrderStatus(
  orderId: number,
  to: OrderStatus,
  { onlyFrom, force = false }: ChangeOptions = {},
): Promise<ChangeOrderStatusResult | null> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) return null;

    const from = order.status;
    if (from === to || (onlyFrom && !onlyFrom.includes(from))) {
      return { changed: false, from, order };
    }

    // Умова на старий статус: якщо статус паралельно змінив хтось інший
    // (повтор вебхука, адмін), склад не буде повернуто чи списано двічі.
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: from },
      data: {
        status: to,
        // Дата доставки — лише поки замовлення в статусі DELIVERED
        ...(to === "DELIVERED" && { deliveredAt: new Date() }),
        ...(from === "DELIVERED" && { deliveredAt: null }),
      },
    });
    if (count === 0) return { changed: false, from, order };

    const lines = orderStockLines(order.items);

    if (to === "CANCELLED") {
      for (const { productItemId, quantity } of lines) {
        // updateMany не падає, якщо варіант товару вже видалили
        await tx.productItem.updateMany({
          where: { id: productItemId },
          data: { stock: { increment: quantity } },
        });
      }
    } else if (from === "CANCELLED") {
      for (const { productItemId, productName, quantity } of lines) {
        const { count: taken } = await tx.productItem.updateMany({
          where: force
            ? { id: productItemId }
            : { id: productItemId, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (taken === 0 && !force) {
          throw new OutOfStockError(
            `${productName}: brak ${quantity} szt. w magazynie, nie można przywrócić zamówienia`,
          );
        }
      }
    }

    return { changed: true, from, order: { ...order, status: to } };
  });
}
