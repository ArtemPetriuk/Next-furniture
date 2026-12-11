import { NextRequest, NextResponse } from "next/server";
import { validateNewPassword } from "@/lib/password-change";
import {
  CODE_EXPIRED_MESSAGE,
  findUserByEmailForReset,
  setPasswordWithCode,
} from "@/lib/password-code";

// POST /api/auth/password-reset — новий пароль за кодом із листа (без входу)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim() : "";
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

    const user = email ? await findUserByEmailForReset(email) : null;
    if (!user) {
      // Та сама відповідь, що й для простроченого коду
      return NextResponse.json(
        { message: CODE_EXPIRED_MESSAGE },
        { status: 400 },
      );
    }

    const result = await setPasswordWithCode(user.id, code, password as string);
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
      );
    }

    // Точна адреса з бази — щоб одразу увійти, навіть якщо в формі інший регістр
    return NextResponse.json({
      message: "Hasło zostało zmienione",
      email: result.email,
    });
  } catch (error) {
    console.error("[PASSWORD_RESET] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
