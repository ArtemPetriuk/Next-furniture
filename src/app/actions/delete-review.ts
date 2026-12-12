"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";

/** Модерація: адмін видаляє відгук (спам, образи, не про товар). */
export async function deleteReview(id: number) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Opinia nie istnieje." };
  }

  try {
    const review = await prisma.review.delete({
      where: { id },
      select: { productId: true },
    });

    revalidatePath(`/product/${review.productId}`);
    revalidatePath("/admin/reviews");
    return { success: true };
  } catch (error) {
    console.error("❌ [DELETE_REVIEW_ERROR]", error);
    return { success: false, error: "Nie udało się usunąć opinii." };
  }
}
