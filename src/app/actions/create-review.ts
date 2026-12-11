"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { getUserSession } from "@/lib/get-user-session";
import { hasPurchasedProduct } from "@/lib/has-purchased-product";

const MAX_TEXT_LENGTH = 2000;

export async function createReview(data: {
  productId: number;
  rating: number;
  text: string;
}) {
  // Автора беремо із сесії, а не з даних форми: інакше можна писати від чужого імені
  const session = await getUserSession();
  if (!session?.id) {
    return { success: false, error: "Zaloguj się, aby dodać opinię." };
  }
  const userId = Number(session.id);
  const productId = Number(data.productId);

  const rating = Number(data.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { success: false, error: "Ocena musi być od 1 do 5." };
  }

  const text = String(data.text ?? "").trim();
  if (!text) return { success: false, error: "Napisz treść opinii." };
  if (text.length > MAX_TEXT_LENGTH) {
    return {
      success: false,
      error: `Opinia może mieć maksymalnie ${MAX_TEXT_LENGTH} znaków.`,
    };
  }

  try {
    if (!(await hasPurchasedProduct(userId, productId))) {
      return {
        success: false,
        error: "Opinię może dodać tylko osoba, która kupiła ten produkt.",
      };
    }

    const existing = await prisma.review.findFirst({
      where: { userId, productId },
      select: { id: true },
    });
    if (existing) {
      return { success: false, error: "Już oceniłeś ten produkt." };
    }

    await prisma.review.create({
      data: { productId, userId, rating, text },
    });

    revalidatePath(`/product/${productId}`);
    return { success: true };
  } catch (error) {
    console.error(" [CREATE_REVIEW_ERROR]", error);
    return { success: false, error: "Nie udało się dodać opinii." };
  }
}
