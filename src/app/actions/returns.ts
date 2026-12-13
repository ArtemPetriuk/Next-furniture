"use server";

import Stripe from "stripe";
import { Prisma, ReturnStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";
import { sendReturnEmail } from "@/lib/mail";
import {
  RETURN_COMMENT_MAX,
  RETURN_REASONS,
  ReturnError,
  ReturnSelection,
  isReturnWindowOpen,
  parseReturnItems,
  quoteReturn,
} from "@/lib/returns";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

type Result = { success: boolean; message?: string };

const ORDER_FOR_EMAIL = {
  select: { id: true, email: true, fullName: true },
} as const;

const revalidate = () => {
  revalidatePath("/admin/returns");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
};

/* ------------------------------------------------------------------ */
/* Клієнт                                                               */
/* ------------------------------------------------------------------ */

export async function createReturn(input: {
  orderId: number;
  items: ReturnSelection;
  reason: string;
  comment?: string;
}): Promise<Result & { returnId?: number }> {
  const session = await getUserSession();
  if (!session?.id) {
    return { success: false, message: "Zaloguj się, aby zgłosić zwrot" };
  }

  const reason = String(input.reason ?? "");
  if (!(RETURN_REASONS as readonly string[]).includes(reason)) {
    return { success: false, message: "Wybierz powód zwrotu" };
  }
  const comment = String(input.comment ?? "")
    .trim()
    .slice(0, RETURN_COMMENT_MAX);
  const selection: ReturnSelection = Array.isArray(input.items)
    ? input.items.map((i) => ({
        lineIndex: Number(i?.lineIndex),
        quantity: Number(i?.quantity),
      }))
    : [];

  try {
    // Serializable: дві заяви одночасно не повернуть більше штук, ніж куплено
    const created = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: Number(input.orderId) },
          include: { returns: { select: { status: true, items: true } } },
        });
        if (!order || order.userId !== Number(session.id)) {
          throw new ReturnError("Nie znaleziono zamówienia");
        }
        if (!isReturnWindowOpen(order)) {
          throw new ReturnError(
            "Zwrot można zgłosić w ciągu 14 dni od dostarczenia zamówienia",
          );
        }

        const quote = quoteReturn(order, order.returns, selection);

        return tx.returnRequest.create({
          data: {
            orderId: order.id,
            items: quote.items as unknown as Prisma.InputJsonValue,
            itemsAmount: quote.itemsAmount,
            deliveryRefund: quote.deliveryRefund,
            amount: quote.amount,
            reason,
            comment: comment || null,
          },
          include: { order: ORDER_FOR_EMAIL },
        });
      },
      { isolationLevel: "Serializable" },
    );

    await sendReturnEmail("requested", created);
    revalidate();
    return { success: true, returnId: created.id };
  } catch (error) {
    if (error instanceof ReturnError) {
      return { success: false, message: error.message };
    }
    // Конфлікт серіалізації: інша заява щойно змінила дані
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return { success: false, message: "Spróbuj ponownie za chwilę" };
    }
    console.error("[RETURN_CREATE]", error);
    return { success: false, message: "Nie udało się zgłosić zwrotu" };
  }
}

/* ------------------------------------------------------------------ */
/* Адмін                                                                */
/* ------------------------------------------------------------------ */

/**
 * Міняє статус, лише якщо повернення досі в `from`: подвійний клік чи дві
 * вкладки адмінки не повернуть товар на склад і гроші двічі.
 */
async function moveReturn(
  id: number,
  from: ReturnStatus[],
  data: Prisma.ReturnRequestUpdateManyMutationInput,
  tx: Prisma.TransactionClient = prisma,
) {
  const { count } = await tx.returnRequest.updateMany({
    where: { id, status: { in: from } },
    data,
  });
  return count > 0;
}

const STALE = "Status zwrotu właśnie się zmienił — odśwież stronę.";

export async function acceptReturn(id: number): Promise<Result> {
  if (!(await isAdmin())) return { success: false, message: NO_ACCESS };

  if (!(await moveReturn(id, ["REQUESTED"], { status: "ACCEPTED" }))) {
    return { success: false, message: STALE };
  }
  const ret = await prisma.returnRequest.findUnique({
    where: { id },
    include: { order: ORDER_FOR_EMAIL },
  });
  if (ret) await sendReturnEmail("accepted", ret);
  revalidate();
  return { success: true };
}

export async function rejectReturn(id: number, note: string): Promise<Result> {
  if (!(await isAdmin())) return { success: false, message: NO_ACCESS };

  const adminNote = String(note ?? "")
    .trim()
    .slice(0, RETURN_COMMENT_MAX);
  if (!adminNote) {
    return { success: false, message: "Podaj klientowi powód odrzucenia" };
  }
  if (
    !(await moveReturn(id, ["REQUESTED", "ACCEPTED"], {
      status: "REJECTED",
      adminNote,
    }))
  ) {
    return { success: false, message: STALE };
  }
  const ret = await prisma.returnRequest.findUnique({
    where: { id },
    include: { order: ORDER_FOR_EMAIL },
  });
  if (ret) await sendReturnEmail("rejected", ret);
  revalidate();
  return { success: true };
}

/** Меблі приїхали назад: повертаємо їх на склад і одразу гроші клієнтові. */
export async function receiveReturn(id: number): Promise<Result> {
  if (!(await isAdmin())) return { success: false, message: NO_ACCESS };

  const moved = await prisma.$transaction(async (tx) => {
    const ret = await tx.returnRequest.findUnique({ where: { id } });
    if (!ret) return false;
    if (
      !(await moveReturn(
        id,
        ["ACCEPTED"],
        { status: "RECEIVED", receivedAt: new Date() },
        tx,
      ))
    ) {
      return false;
    }
    for (const item of parseReturnItems(ret.items)) {
      if (!item.productItemId) continue;
      // updateMany не падає, якщо варіант товару вже видалили
      await tx.productItem.updateMany({
        where: { id: item.productItemId },
        data: { stock: { increment: item.quantity } },
      });
    }
    return true;
  });

  if (!moved) return { success: false, message: STALE };
  revalidate();
  return refund(id);
}

/** Повторна спроба повернути гроші, якщо Stripe минулого разу відмовив. */
export async function retryRefund(id: number): Promise<Result> {
  if (!(await isAdmin())) return { success: false, message: NO_ACCESS };
  const result = await refund(id);
  revalidate();
  return result;
}

/** Гроші повернули поза сайтом (напр. замовлення без оплати через Stripe). */
export async function markRefundedManually(id: number): Promise<Result> {
  if (!(await isAdmin())) return { success: false, message: NO_ACCESS };

  if (
    !(await moveReturn(id, ["RECEIVED"], {
      status: "REFUNDED",
      refundedAt: new Date(),
      refundError: null,
    }))
  ) {
    return { success: false, message: STALE };
  }
  const ret = await prisma.returnRequest.findUnique({
    where: { id },
    include: { order: ORDER_FOR_EMAIL },
  });
  if (ret) await sendReturnEmail("refunded", ret);
  revalidate();
  return { success: true };
}

/**
 * Refund у Stripe на суму повернення. Ключ ідемпотентності — id повернення,
 * тож повтор після збою мережі не поверне гроші двічі.
 */
async function refund(id: number): Promise<Result> {
  const ret = await prisma.returnRequest.findUnique({
    where: { id },
    include: {
      order: {
        select: { id: true, email: true, fullName: true, paymentId: true },
      },
    },
  });
  if (!ret || ret.status !== "RECEIVED")
    return { success: false, message: STALE };

  try {
    let refundId: string | null = null;

    if (ret.amount > 0) {
      if (!ret.order.paymentId) {
        throw new ReturnError(
          "Zamówienie nie ma płatności Stripe — zwróć pieniądze ręcznie.",
        );
      }
      const session = await stripe.checkout.sessions.retrieve(
        ret.order.paymentId,
      );
      const paymentIntent =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;
      if (!paymentIntent) {
        throw new ReturnError("Stripe nie ma płatności dla tego zamówienia.");
      }

      const created = await stripe.refunds.create(
        {
          payment_intent: paymentIntent,
          amount: Math.round(ret.amount * 100),
          metadata: {
            return_id: String(ret.id),
            order_id: String(ret.order.id),
          },
        },
        { idempotencyKey: `return-${ret.id}-refund` },
      );
      refundId = created.id;
    }

    await moveReturn(id, ["RECEIVED"], {
      status: "REFUNDED",
      refundId,
      refundedAt: new Date(),
      refundError: null,
    });
    await sendReturnEmail("refunded", ret);
    return { success: true };
  } catch (error) {
    const message =
      error instanceof ReturnError
        ? error.message
        : error instanceof Stripe.errors.StripeError
          ? `Stripe: ${error.message}`
          : "Nie udało się zwrócić pieniędzy";
    if (!(error instanceof ReturnError))
      console.error("[RETURN_REFUND]", error);

    await prisma.returnRequest.update({
      where: { id },
      data: { refundError: message },
    });
    return {
      success: false,
      message: `Meble przyjęte na magazyn, ale zwrot pieniędzy nie powiódł się. ${message}`,
    };
  }
}
