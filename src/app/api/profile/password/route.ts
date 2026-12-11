import { NextRequest, NextResponse } from "next/server";
import prisma from "@prisma/prisma-client";
import { getUserSession } from "@/lib/get-user-session";
import { validateNewPassword } from "@/lib/password-change";
import { setPasswordWithCode } from "@/lib/password-code";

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
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json(
        { message: "Nie znaleziono użytkownika" },
        { status: 404 },
      );
    }

    const result = await setPasswordWithCode(user.id, code, password as string);
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({ message: "Hasło zostało zmienione" });
  } catch (error) {
    console.error("[PASSWORD_CHANGE] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
