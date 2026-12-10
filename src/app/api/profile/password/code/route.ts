import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { hash } from "bcryptjs";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { sendPasswordCodeEmail } from "@/lib/mail";
import {
  PASSWORD_CODE_RESEND_SECONDS,
  PASSWORD_CODE_TTL_MINUTES,
} from "@/lib/password-change";

// POST /api/profile/password/code — надсилає на пошту користувача
// 6-значний код для зміни пароля
export async function POST() {
  try {
    const sessionUser = await getUserSession();
    if (!sessionUser?.email) {
      return NextResponse.json(
        { message: "Zaloguj się, aby zmienić hasło" },
        { status: 401 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: sessionUser.email },
      select: { id: true, email: true },
    });
    if (!user) {
      return NextResponse.json(
        { message: "Nie znaleziono użytkownika" },
        { status: 404 },
      );
    }

    // Не частіше, ніж раз на хвилину (захист від спаму на пошту)
    const existing = await prisma.verificationCode.findUnique({
      where: { userId: user.id },
      select: { createdAt: true },
    });
    if (existing) {
      const secondsSince = (Date.now() - existing.createdAt.getTime()) / 1000;
      if (secondsSince < PASSWORD_CODE_RESEND_SECONDS) {
        return NextResponse.json(
          {
            message: `Kod został już wysłany. Spróbuj ponownie za ${Math.ceil(
              PASSWORD_CODE_RESEND_SECONDS - secondsSince,
            )} s.`,
          },
          { status: 429 },
        );
      }
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    // У базі зберігаємо лише хеш коду, як і пароль
    const codeHash = await hash(code, 10);

    await prisma.verificationCode.upsert({
      where: { userId: user.id },
      create: { userId: user.id, code: codeHash },
      update: { code: codeHash, createdAt: new Date() },
    });

    try {
      await sendPasswordCodeEmail(user.email, code, PASSWORD_CODE_TTL_MINUTES);
    } catch (error) {
      console.error("[PASSWORD_CODE] Email error", error);
      // Лист не дійшов — код недійсний, щоб можна було одразу спробувати знову
      await prisma.verificationCode.delete({ where: { userId: user.id } });
      return NextResponse.json(
        { message: "Nie udało się wysłać e-maila. Spróbuj ponownie później." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      message: `Kod został wysłany na ${user.email}`,
      email: user.email,
    });
  } catch (error) {
    console.error("[PASSWORD_CODE] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
