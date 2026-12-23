import { NextRequest, NextResponse } from "next/server";
import { findUserByCredentials, issuePasswordCode } from "@/lib/password-code";

// POST /api/auth/verify-email/code — новий код для підтвердження пошти
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    const user = await findUserByCredentials(email, password);
    if (!user) {
      return NextResponse.json(
        { message: "Nieprawidłowy e-mail lub hasło" },
        { status: 400 },
      );
    }
    if (user.verified) {
      return NextResponse.json(
        { message: "Ten adres jest już potwierdzony. Zaloguj się." },
        { status: 400 },
      );
    }

    const result = await issuePasswordCode(user, "verify");
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({ message: "Kod został wysłany" });
  } catch (error) {
    console.error("[VERIFY_EMAIL_CODE] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
