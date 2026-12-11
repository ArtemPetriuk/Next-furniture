import { NextResponse } from "next/server";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { issuePasswordCode } from "@/lib/password-code";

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

    const result = await issuePasswordCode(user, "change");
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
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
