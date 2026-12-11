"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";

export async function updateStock(id: number, stock: number) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };

  const value = Number(stock);
  if (!Number.isInteger(value) || value < 0) {
    return { success: false, error: "Nieprawidłowa ilość" };
  }

  try {
    await prisma.productItem.update({
      where: { id: Number(id) },
      data: { stock: value },
    });

    // Оновлюємо кеш сторінки, щоб дані були актуальними
    revalidatePath("/admin/inventory");
    return { success: true };
  } catch (error) {
    console.error("problem with updating stock", error);
    return { success: false };
  }
}
