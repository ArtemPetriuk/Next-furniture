"use server";

import Stripe from "stripe";
import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { OrderStatus } from "@prisma/client";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";
import { changeOrderStatus } from "@/lib/order-status";
import { OutOfStockError } from "@/lib/stock";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

type Result = { success: boolean; message?: string };

export async function updateOrderStatus(
  id: number,
  status: OrderStatus,
): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, message: NO_ACCESS };
  }
  if (!Object.values(OrderStatus).includes(status)) {
    return { success: false, message: "Nieznany status" };
  }

  try {
    const blockedByState = await checkTransition(id, status);
    if (blockedByState) return { success: false, message: blockedByState };

    if (status === "CANCELLED") {
      const blocked = await closeStripeCheckout(id);
      if (blocked) return { success: false, message: blocked };
    }

    // Скасування повертає товар на склад, відновлення — списує знову
    const result = await changeOrderStatus(id, status);
    if (!result) {
      return { success: false, message: "Nie znaleziono zamówienia" };
    }

    // Odświeżamy cache dla strony zamówień i stanów magazynowych
    revalidatePath("/admin/orders");
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/returns");
    return { success: true };
  } catch (error) {
    if (error instanceof OutOfStockError) {
      return { success: false, message: error.message };
    }
    console.error("Błąd podczas aktualizacji statusu:", error);
    return { success: false };
  }
}

/**
 * Закриває сесію оплати неоплаченого замовлення, щоб клієнт не заплатив за
 * скасоване (посилання з листа діє PAYMENT_WINDOW_MINUTES). Повертає текст, якщо скасовувати
 * не можна, бо гроші вже прийшли.
 */
async function closeStripeCheckout(orderId: number): Promise<string | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true, paymentId: true },
  });
  // Старі замовлення не мають id сесії; їхні сесії вже давно протерміновані
  if (order?.status !== "PENDING" || !order.paymentId) return null;

  try {
    const session = await stripe.checkout.sessions.retrieve(order.paymentId);

    if (session.status === "open") {
      await stripe.checkout.sessions.expire(session.id);
      return null;
    }
    if (session.status === "complete" && session.payment_status !== "unpaid") {
      return "Klient już opłacił to zamówienie — najpierw zwróć pieniądze w Stripe.";
    }
    return null;
  } catch (error) {
    // Сесії немає (інший ключ Stripe) — скасуванню це не заважає
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.code === "resource_missing"
    ) {
      return null;
    }
    throw error;
  }
}

/**
 * Переходи, які зламали б повернення: «Dostarczone» лише для оплаченого
 * замовлення, а замовлення зі зверненням про повернення лишається доставленим
 * (інакше склад і гроші порахувались би двічі).
 */
async function checkTransition(
  orderId: number,
  to: OrderStatus,
): Promise<string | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      status: true,
      _count: {
        select: { returns: { where: { status: { not: "REJECTED" } } } },
      },
    },
  });
  if (!order || order.status === to) return null;

  if (to === "DELIVERED" && order.status !== "SUCCEEDED") {
    return "Dostarczone może być tylko opłacone zamówienie.";
  }
  if (order._count.returns > 0) {
    return "Do zamówienia zgłoszono zwrot — obsłuż go w zakładce Zwroty.";
  }
  return null;
}
