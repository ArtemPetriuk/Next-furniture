"use server";

import prisma from "../../../prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { Prisma } from "@prisma/client";

export async function updateUserInfo(body: Prisma.UserUpdateInput) {
  try {
    const currentUser = await getUserSession();

    if (!currentUser) {
      throw new Error("User not authenticated");
    }

    const userId = Number(currentUser.id);

    // Шукаємо користувача в базі
    const findUser = await prisma.user.findFirst({
      where: { id: userId },
    });

    // Готуємо дані для оновлення. Email і пароль тут НЕ змінюються:
    // email — це логін (без підтвердження міняти не можна),
    // пароль — лише через код із листа (/api/profile/password).
    const updateData: Prisma.UserUpdateInput = {
      fullName: body.fullName,
      phone: body.phone, // Нове поле
      address: body.address, // Нове поле
    };

    await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
  } catch (error) {
    console.error("[UPDATE_USER_INFO] Error:", error);
    throw error;
  }
}
