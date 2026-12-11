import prisma from "@prisma/prisma-client";
import { parseOrderItems } from "./order-summary";

/** Чи є в користувача оплачене замовлення з цим товаром. */
export async function hasPurchasedProduct(
  userId: number,
  productId: number,
): Promise<boolean> {
  const paidOrders = await prisma.order.findMany({
    where: { userId, status: "SUCCEEDED" },
    select: { items: true },
  });

  return paidOrders.some((order) =>
    parseOrderItems(order.items).some((item) => {
      // Знімки замовлень мали різну форму в різних версіях
      const id =
        item?.productId ??
        item?.productItem?.productId ??
        item?.productItem?.product?.id ??
        item?.product?.id;
      return Number(id) === productId;
    }),
  );
}
