import { NextRequest, NextResponse } from "next/server";
import {
  findUserByCredentials,
  verifyEmailWithCode,
} from "@/lib/password-code";

// POST /api/auth/verify-email — підтвердження пошти кодом із листа.
// Пароль теж потрібен: підтвердити акаунт може лише той, хто його створив.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { message: "Kod musi składać się z 6 cyfr" },
        { status: 400 },
      );
    }

    const user = await findUserByCredentials(email, password);
    if (!user) {
      return NextResponse.json(
        { message: "Nieprawidłowy e-mail lub hasło" },
        { status: 400 },
      );
    }

    if (!user.verified) {
      const result = await verifyEmailWithCode(user.id, code);
      if (!result.ok) {
        return NextResponse.json(
          { message: result.message },
          { status: result.status },
        );
      }
    }

    return NextResponse.json({ message: "Adres e-mail został potwierdzony" });
  } catch (error) {
    console.error("[VERIFY_EMAIL] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
