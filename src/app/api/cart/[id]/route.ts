import { updateCartTotalAmount } from "@/lib/update-cart-total-amount";
import prisma from "@prisma/prisma-client";
import { NextRequest, NextResponse } from "next/server";
import { stockLimitMessage } from "@/lib/stock";

// Позицію шукаємо лише в кошику з cookie: id послідовні, і без цієї умови
// можна було б змінити чужий кошик. Чужа й неіснуюча позиція — та сама відповідь.
const itemNotFound = () =>
  NextResponse.json(
    { message: "Nie znaleziono produktu w koszyku" },
    { status: 404 },
  );

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = Number(params.id);
    const data = (await req.json()) as { quantity: number };
    const token = req.cookies.get("cartToken")?.value;

    if (!token) {
      return itemNotFound();
    }

    const quantity = Math.floor(Number(data.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      return NextResponse.json(
        { message: "Nieprawidłowa ilość" },
        { status: 400 },
      );
    }

    const cartItem = await prisma.cartItem.findFirst({
      where: {
        id,
        cart: { token },
      },
      include: {
        productItem: {
          select: { stock: true, product: { select: { name: true } } },
        },
      },
    });

    if (!cartItem) {
      return itemNotFound();
    }

    // Склад: збільшувати можна лише в межах залишку. Інші рядки
    // з тим самим варіантом (інший колір/додатки) ділять той самий склад.
    // Зменшувати можна завжди — так клієнт може виправити кошик.
    if (quantity > cartItem.quantity) {
      const others = await prisma.cartItem.aggregate({
        where: {
          cartId: cartItem.cartId,
          productItemId: cartItem.productItemId,
          id: { not: id },
        },
        _sum: { quantity: true },
      });
      const available = Math.max(
        0,
        cartItem.productItem.stock - (others._sum.quantity ?? 0),
      );

      if (quantity > available) {
        return NextResponse.json(
          {
            message: stockLimitMessage(
              cartItem.productItem.product.name,
              available,
            ),
          },
          { status: 409 },
        );
      }
    }

    await prisma.cartItem.update({
      where: {
        id,
      },
      data: {
        quantity,
      },
    });

    const updatedUserCart = await updateCartTotalAmount(token);

    return NextResponse.json(updatedUserCart);
  } catch (error) {
    console.error("[CART_PATCH] Server error", error);
    return NextResponse.json(
      { message: "Nie udało się zaktualizować koszyka" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = Number(params.id);
    const token = req.cookies.get("cartToken")?.value;

    if (!token) {
      return itemNotFound();
    }

    const cartItem = await prisma.cartItem.findFirst({
      where: {
        id,
        cart: { token },
      },
    });

    if (!cartItem) {
      return itemNotFound();
    }

    await prisma.cartItem.delete({
      where: {
        id: Number(params.id),
      },
    });

    const updatedUserCart = await updateCartTotalAmount(token);

    return NextResponse.json(updatedUserCart);
  } catch (error) {
    console.error("[CART_DELETE] Server error", error);
    return NextResponse.json(
      { message: "Nie udało się usunąć koszyka" },
      { status: 500 }
    );
  }
}
