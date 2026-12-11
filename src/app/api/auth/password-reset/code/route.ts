import { NextRequest, NextResponse } from "next/server";
import {
  findUserByEmailForReset,
  issuePasswordCode,
} from "@/lib/password-code";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Однакова відповідь для будь-якої адреси: так через форму не дізнатися,
// чи є в магазині акаунт із цим e-mail
const SENT_MESSAGE =
  "Jeśli konto z tym adresem istnieje, wysłaliśmy na nie kod.";

// POST /api/auth/password-reset/code — «Nie pamiętasz hasła?»: код на пошту
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === "string" ? body.email.trim() : "";

    if (!EMAIL_RE.test(email) || email.length > 254) {
      return NextResponse.json(
        { message: "Wprowadź poprawny adres e-mail" },
        { status: 400 },
      );
    }

    const user = await findUserByEmailForReset(email);
    if (user) {
      const result = await issuePasswordCode(user, "reset");
      // Повтор раніше ніж за хвилину мовчки пропускаємо: попередній код
      // ще діє, а 429 видав би, що акаунт існує
      if (!result.ok && result.status !== 429) {
        return NextResponse.json(
          { message: result.message },
          { status: result.status },
        );
      }
    }

    return NextResponse.json({ message: SENT_MESSAGE });
  } catch (error) {
    console.error("[PASSWORD_RESET_CODE] Server error", error);
    return NextResponse.json(
      { message: "Wewnętrzny błąd serwera" },
      { status: 500 },
    );
  }
}
