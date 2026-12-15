import { NextResponse, NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getToken } from "next-auth/jwt";
import Stripe from "stripe";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { Prisma } from "@prisma/client";
import { sendOrderCreatedEmail } from "@/lib/mail";
import { buildOrderSnapshot } from "@/lib/order-summary";
import { DELIVERY_OPTIONS, PICKUP_ADDRESS } from "@/lib/delivery";
import { checkoutFormSchema } from "@/components/shared/checkout/checkout-form-schema";
import { PAYMENT_WINDOW_MINUTES, changeOrderStatus } from "@/lib/order-status";
import {
  OutOfStockError,
  findStockShortages,
  groupStockDemand,
} from "@/lib/stock";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    // Ті самі правила, що й у формі: запит можна надіслати й в обхід неї
    const parsed = checkoutFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: parsed.error.issues[0]?.message ?? "Sprawdź dane zamówienia",
        },
        { status: 400 },
      );
    }
    const form = parsed.data;
    const delivery = DELIVERY_OPTIONS[form.deliveryMethod];

    const cookieStore = cookies();
    const cartToken = cookieStore.get("cartToken")?.value;

    if (!cartToken) {
      return NextResponse.json(
        { error: "Nie znaleziono tokenu koszyka" },
        { status: 404 },
      );
    }

    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

    // 1. Pobieramy poprawne wewnętrzne ID użytkownika z bazy danych
    let userId: number | null = null;
    if (token?.email) {
      const user = await prisma.user.findFirst({
        where: { email: token.email },
      });
      if (user) {
        userId = user.id;
      }
    }

    // 2. Wyszukujemy koszyk użytkownika
    const userCart = await prisma.cart.findFirst({
      where: { token: cartToken },
      include: {
        items: {
          include: {
            productItem: {
              include: { product: { include: { colorImages: true } } },
            },
            additionally: true,
            colors: true,
          },
        },
      },
    });

    if (!userCart || userCart.items.length === 0) {
      return NextResponse.json({ error: "Koszyk jest pusty" }, { status: 400 });
    }

    // Sprawdzamy stan magazynu przed utworzeniem zamówienia, żeby klient
    // dostał zrozumiały komunikat zamiast ogólnego błędu.
    const stockDemand = groupStockDemand(userCart.items);
    const shortages = findStockShortages(stockDemand);
    if (shortages.length > 0) {
      return NextResponse.json(
        {
          message: `Zmniejsz ilość w koszyku. ${shortages.join("; ")}`,
        },
        { status: 409 },
      );
    }

    // 3. Obliczanie cen — snapshot zamówienia.
    // Suma liczona z tych samych pozycji, które zapisujemy w zamówieniu
    // (cena wariantu + dodatki) × ilość + montaż, więc totalAmount zawsze
    // zgadza się z listą pozycji w historii i panelu admina.
    const { items: orderItems, totalAmount: finalTotalAmount } =
      buildOrderSnapshot(userCart.items, {
        // Монтаж робимо в клієнта вдома, тож при самовивозі його немає
        montage: body.isMontageEnabled === true && delivery.toCustomer,
        delivery: form.deliveryMethod,
      });

    // 4. TRANSAKCJA
    const order = await prisma.$transaction(async (tx) => {
      // Odejmujemy ze stanu tylko wtedy, gdy wciąż wystarcza sztuk
      // (warunek w samym UPDATE, więc dwa zamówienia naraz nie zejdą poniżej zera)
      for (const { productItemId, productName, quantity } of stockDemand) {
        const { count } = await tx.productItem.updateMany({
          where: { id: productItemId, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });

        if (count === 0) {
          throw new OutOfStockError(
            `${productName}: stan magazynu właśnie się zmienił. Odśwież koszyk i spróbuj ponownie.`,
          );
        }
      }

      const newOrder = await tx.order.create({
        data: {
          token: cartToken,
          userId: userId,
          fullName: `${form.firstName} ${form.lastName}`,
          email: form.email,
          phone: form.phone,
          address: delivery.toCustomer ? form.address : PICKUP_ADDRESS,
          comment: form.comment?.trim() || null,
          totalAmount: finalTotalAmount,
          status: "PENDING",
          items: orderItems as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.cart.update({
        where: { id: userCart.id },
        data: { totalAmount: 0 },
      });

      await tx.cartItem.deleteMany({
        where: { cartId: userCart.id },
      });

      return newOrder;
    });

    // 5. TWORZENIE SESJI PŁATNOŚCI STRIPE
    // Товар уже списано зі складу: якщо сесію не вдалося створити,
    // скасовуємо замовлення, щоб він повернувся (інакше завис би назавжди).
    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create({
        line_items: [
          {
            price_data: {
              currency: "pln",
              product_data: { name: `Zamówienie #${order.id}` },
              unit_amount: Math.round(finalTotalAmount * 100),
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        // Email клієнт уже ввів у формі замовлення — Stripe показує його
        // готовим і не просить вводити вдруге (форма його вже перевірила)
        customer_email: form.email,
        // {CHECKOUT_SESSION_ID} Stripe підставляє сам — сторінка успіху перевіряє за ним оплату
        success_url: `${process.env.NEXTAUTH_URL}/checkout/success?orderId=${order.id}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.NEXTAUTH_URL}/checkout`,
        metadata: { order_id: order.id },
        // Stripe рахує мінімум 30 хв від створення сесії на своєму боці, а це
        // трохи пізніше за Date.now(), тому +1 хв запасу, інакше запит відхилять
        expires_at:
          Math.floor(Date.now() / 1000) + (PAYMENT_WINDOW_MINUTES + 1) * 60,
        // Назва, іконка й колір магазину на сторінці оплати замість заглушки Stripe.
        // Іконку Stripe завантажує сам, тож її передаємо лише з публічної https-адреси.
        branding_settings: {
          display_name: "Next Furniture",
          button_color: "#7c3aed",
          ...(process.env.NEXTAUTH_URL?.startsWith("https://") && {
            icon: {
              type: "url",
              url: new URL("/images/logo1.png", process.env.NEXTAUTH_URL).href,
            },
          }),
        },
      });
    } catch (error) {
      await changeOrderStatus(order.id, "CANCELLED").catch((cancelError) =>
        console.error(
          "[CHECKOUT_POST] Nie udało się anulować zamówienia",
          cancelError,
        ),
      );
      throw error;
    }

    // id сесії потрібен, щоб при скасуванні в адмінці закрити оплату в Stripe
    const savedOrder = await prisma.order.update({
      where: { id: order.id },
      data: { paymentId: session.id },
    });

    // 6. Wysyłanie e-maila z potwierdzeniem utworzenia
    await sendOrderCreatedEmail(savedOrder, session.url || "");

    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (error instanceof OutOfStockError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("[CHECKOUT_POST] Error", error);
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Wewnętrzny błąd serwera",
      },
      { status: 500 },
    );
  }
}

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getUserSession();

    if (!session) {
      return NextResponse.json({ message: "Nieautoryzowane" }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      where: { userId: Number(session.id) },
      orderBy: { createdAt: "desc" },
      include: {
        returns: {
          select: {
            id: true,
            status: true,
            amount: true,
            deliveryRefund: true,
            items: true,
            adminNote: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json(orders);
  } catch (error) {
    console.error("[ORDERS_GET] Error:", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
