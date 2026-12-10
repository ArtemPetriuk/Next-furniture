import { NextRequest, NextResponse } from "next/server";
import { compare, hash } from "bcryptjs";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { sendPasswordChangedEmail } from "@/lib/mail";
import {
  PASSWORD_CODE_MAX_ATTEMPTS,
  PASSWORD_CODE_TTL_MINUTES,
  validateNewPassword,
} from "@/lib/password-change";

// POST /api/profile/password — зміна пароля за кодом із листа
export async function POST(req: NextRequest) {
  try {
    const sessionUser = await getUserSession();
    if (!sessionUser?.email) {
      return NextResponse.json(
        { message: "Zaloguj się, aby zmienić hasło" },
        { status: 401 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const password = body.password;

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { message: "Kod musi składać się z 6 cyfr" },
        { status: 400 },
      );
    }

    const passwordError = validateNewPassword(password);
    if (passwordError) {
      return NextResponse.json({ message: passwordError }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: sessionUser.email },
      select: { id: true, email: true, verificationCode: true },
    });
    if (!user) {
      return NextResponse.json(
        { message: "Nie znaleziono użytkownika" },
        { status: 404 },
      );
    }

    const record = user.verificationCode;
    const ttlMs = PASSWORD_CODE_TTL_MINUTES * 60 * 1000;
    const isExpired =
      !record || Date.now() - record.createdAt.getTime() > ttlMs;

    if (isExpired) {
      return NextResponse.json(
        { message: "Kod wygasł. Wyślij nowy kod." },
        { status: 400 },
      );
    }

    // Кожна спроба «старить» код (ліміт спроб без окремої колонки).
    // Умова по createdAt робить це атомарно: паралельні запити не обійдуть ліміт.
    const attemptPenaltyMs = ttlMs / PASSWORD_CODE_MAX_ATTEMPTS;
    const agedCreatedAt = new Date(
      record.createdAt.getTime() - attemptPenaltyMs,
    );
    const { count } = await prisma.verificationCode.updateMany({
      where: { userId: user.id, createdAt: record.createdAt },
      data: { createdAt: agedCreatedAt },
    });
    if (count === 0) {
      return NextResponse.json(
        { message: "Spróbuj ponownie za chwilę" },
        { status: 429 },
      );
    }

    if (!(await compare(code, record.code))) {
      const remaining = Math.max(
        0,
        Math.floor((ttlMs - (Date.now() - agedCreatedAt.getTime())) / attemptPenaltyMs),
      );
      return NextResponse.json(
        {
          message:
            remaining > 0
              ? `Nieprawidłowy kod. Pozostało prób: ${remaining}`
              : "Nieprawidłowy kod. Wyślij nowy kod.",
        },
        { status: 400 },
      );
    }

    const passwordHash = await hash(password as string, 10);

    // Новий пароль і видалення коду — разом (код одноразовий)
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { password: passwordHash },
      }),
      prisma.verificationCode.delete({ where: { userId: user.id } }),
    ]);

    await sendPasswordChangedEmail(user.email);

    return NextResponse.json({ message: "Hasło zostało zmienione" });
  } catch (error) {
    console.error("[PASSWORD_CHANGE] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
