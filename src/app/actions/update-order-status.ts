"use server";

import Stripe from "stripe";
import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { OrderStatus } from "@prisma/client";
import { getUserSession } from "@/lib/get-user-session";
import { changeOrderStatus } from "@/lib/order-status";
import { OutOfStockError } from "@/lib/stock";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

type Result = { success: boolean; message?: string };

export async function updateOrderStatus(
  id: number,
  status: OrderStatus,
): Promise<Result> {
  // Server action можна викликати напряму, оминаючи сторінку адмінки,
  // тож роль перевіряємо тут, а не лише в layout
  if (!(await isAdmin())) {
    return { success: false, message: "Brak uprawnień" };
  }
  if (!Object.values(OrderStatus).includes(status)) {
    return { success: false, message: "Nieznany status" };
  }

  try {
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
    return { success: true };
  } catch (error) {
    if (error instanceof OutOfStockError) {
      return { success: false, message: error.message };
    }
    console.error("Błąd podczas aktualizacji statusu:", error);
    return { success: false };
  }
}

async function isAdmin() {
  const session = await getUserSession();
  if (!session) return false;

  const user = await prisma.user.findFirst({
    where: { id: Number(session.id) },
    select: { role: true },
  });
  return user?.role === "ADMIN";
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
