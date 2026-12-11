"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";

export async function updatePrice(id: number, price: number) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };

  const value = Number(price);
  if (!Number.isInteger(value) || value <= 0) {
    return { success: false, error: "Nieprawidłowa cena" };
  }

  try {
    await prisma.productItem.update({
      where: { id: Number(id) },
      data: { price: value },
    });

    // Оновлюємо кеш сторінки, щоб ціна змінилася миттєво
    revalidatePath("/admin/inventory");
    return { success: true };
  } catch (error) {
    console.error("problem with updating price:", error);
    return { success: false };
  }
}
