import { NextResponse } from "next/server";
import Stripe from "stripe";
import { sendOrderPaidEmail } from "@/lib/mail";
import { changeOrderStatus } from "@/lib/order-status";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

/**
 * Події Stripe, які треба ввімкнути для цього endpointa в дашборді Stripe:
 *  - checkout.session.completed              — оплата пройшла;
 *  - checkout.session.async_payment_succeeded — відкладена оплата пройшла;
 *  - checkout.session.expired                — клієнт не заплатив (PAYMENT_WINDOW_MINUTES після оформлення);
 *  - checkout.session.async_payment_failed    — відкладена оплата не пройшла.
 */
export async function POST(req: Request) {
  // Stripe wymaga odczytania ciała żądania jako surowego tekstu (raw text)
  const body = await req.text();
  const signature = req.headers.get("Stripe-Signature") as string;

  let event: Stripe.Event;

  try {
    // Sprawdzamy, czy to żądanie na pewno pochodzi od Stripe za pomocą naszego sekretu
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET as string,
    );
  } catch (error: any) {
    console.error(`[BŁĄD WEBHOOKA] ${error.message}`);
    return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
  }

  if (!event.type.startsWith("checkout.session.")) {
    return new NextResponse(null, { status: 200 });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const orderId = Number(session.metadata?.order_id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return new NextResponse(null, { status: 200 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        // Для відкладених методів completed приходить ще без грошей —
        // тоді чекаємо на async_payment_succeeded
        if (session.payment_status === "unpaid") break;

        // force: гроші вже отримано, тож навіть скасоване замовлення відновлюємо
        // onlyFrom: повтор події не повинен повернути доставлене замовлення в «Opłacone»
        const result = await changeOrderStatus(orderId, "SUCCEEDED", {
          force: true,
          onlyFrom: ["PENDING", "CANCELLED"],
        });
        if (result?.from === "CANCELLED") {
          console.warn(
            `[WEBHOOK] Zamówienie #${orderId} opłacono po anulowaniu — przywrócono je i ponownie zdjęto towar z magazynu`,
          );
        }
        // Лист лише при справжній зміні: Stripe може надіслати подію повторно
        if (result?.changed) {
          await sendOrderPaidEmail(result.order);
        }
        break;
      }

      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        // Клієнт не заплатив — скасовуємо й повертаємо товар на склад.
        // Лише з PENDING: оплачене вручну чи вже скасоване не чіпаємо.
        const result = await changeOrderStatus(orderId, "CANCELLED", {
          onlyFrom: ["PENDING"],
        });
        if (result?.changed) {
          console.info(
            `[WEBHOOK] Zamówienie #${orderId} anulowane (${event.type}), towar wrócił do magazynu`,
          );
        }
        break;
      }
    }
  } catch (error) {
    // 500 — Stripe повторить подію пізніше
    console.error(`[BŁĄD WEBHOOKA] ${event.type} #${orderId}`, error);
    return new NextResponse("Webhook handler failed", { status: 500 });
  }

  // Obowiązkowo zwracamy status 200, aby Stripe wiedział, że wszystko poprawnie odebraliśmy
  return new NextResponse(null, { status: 200 });
}
