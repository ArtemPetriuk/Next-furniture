import prisma from "@prisma/prisma-client";
import { parseOrderItems } from "./order-summary";
import { PAID_STATUSES } from "./order-status-ui";

/** Хто з цих користувачів має оплачене замовлення з цим товаром. */
export async function purchasersOf(
  userIds: number[],
  productId: number,
): Promise<Set<number>> {
  if (userIds.length === 0) return new Set();

  const paidOrders = await prisma.order.findMany({
    where: { userId: { in: userIds }, status: { in: PAID_STATUSES } },
    select: { userId: true, items: true },
  });

  const buyers = new Set<number>();
  for (const order of paidOrders) {
    if (order.userId === null || buyers.has(order.userId)) continue;
    const hasProduct = parseOrderItems(order.items).some((item) => {
      // Знімки замовлень мали різну форму в різних версіях
      const id =
        item?.productId ??
        item?.productItem?.productId ??
        item?.productItem?.product?.id ??
        item?.product?.id;
      return Number(id) === productId;
    });
    if (hasProduct) buyers.add(order.userId);
  }
  return buyers;
}

/** Чи є в користувача оплачене замовлення з цим товаром. */
export async function hasPurchasedProduct(
  userId: number,
  productId: number,
): Promise<boolean> {
  return (await purchasersOf([userId], productId)).has(userId);
}
