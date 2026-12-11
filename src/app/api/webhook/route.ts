import { NextResponse } from "next/server";
import Stripe from "stripe";
import prisma from "@prisma/prisma-client";
import { sendOrderPaidEmail } from "@/lib/mail";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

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
      process.env.STRIPE_WEBHOOK_SECRET as string
    );
  } catch (error: any) {
    console.error(`[BŁĄD WEBHOOKA] ${error.message}`);
    return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
  }

  // Pobieramy dane sesji
  const session = event.data.object as Stripe.Checkout.Session;

  // Jeśli płatność przebiegła pomyślnie
  if (event.type === "checkout.session.completed") {
    // Pobieramy ID zamówienia, które przekazaliśmy w metadata podczas tworzenia sesji
    const orderId = session?.metadata?.order_id;

    if (orderId) {
      // 1. Aktualizujemy status zamówienia w bazie danych na opłacony
      const order = await prisma.order.update({
        where: { id: Number(orderId) },
        data: { status: "SUCCEEDED" }, // Jeśli w Twojej bazie status nazywa się inaczej, np. "PAID", zmień to tutaj
      });

      // 2. Wysyłamy drugiego e-maila (potwierdzenie płatności)
      await sendOrderPaidEmail(order);
    }
  }

  // Obowiązkowo zwracamy status 200, aby Stripe wiedział, że wszystko poprawnie odebraliśmy
  return new NextResponse(null, { status: 200 });
}