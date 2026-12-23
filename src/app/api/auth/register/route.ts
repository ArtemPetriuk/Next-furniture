import prisma from "../../../../../prisma/prisma-client";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { validateNewPassword } from "@/lib/password-change";
import { issuePasswordCode } from "@/lib/password-code";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FULL_NAME_MAX_LENGTH = 100;

export async function POST(req: Request) {
  try {
    const data = await req.json().catch(() => ({}));
    const email = typeof data.email === "string" ? data.email.trim() : "";
    const fullName =
      typeof data.fullName === "string" ? data.fullName.trim() : "";

    // 1. Перевіряємо поля: форму можна обійти, тож правила повторюємо тут
    if (!email || !fullName || !data.password) {
      return NextResponse.json(
        { message: "Proszę wypełnić wszystkie pola" },
        { status: 400 },
      );
    }
    if (!EMAIL_RE.test(email) || email.length > 254) {
      return NextResponse.json(
        { message: "Wprowadź poprawny adres e-mail" },
        { status: 400 },
      );
    }
    if (fullName.length > FULL_NAME_MAX_LENGTH) {
      return NextResponse.json(
        { message: `Imię może mieć maksymalnie ${FULL_NAME_MAX_LENGTH} znaków` },
        { status: 400 },
      );
    }
    const passwordError = validateNewPassword(data.password);
    if (passwordError) {
      return NextResponse.json({ message: passwordError }, { status: 400 });
    }

    // 2. Чи немає вже такого користувача (без урахування регістру, щоб
    //    Jan@… і jan@… не стали двома різними акаунтами)
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });

    if (user) {
      return NextResponse.json(
        { message: "Użytkownik z tym adresem e-mail już istnieje" },
        { status: 400 },
      );
    }

    // 3. Шифруємо пароль (щоб не зберігати "123456")
    const hashedPassword = await hash(data.password, 10);

    // 4. Створюємо користувача. Увійти він зможе після підтвердження пошти
    const created = await prisma.user.create({
      data: {
        fullName,
        email,
        password: hashedPassword,
        role: "USER",
        provider: "credentials",
      },
      select: { id: true, email: true },
    });

    // 5. Код на пошту. Якщо лист не пішов, акаунт лишається: код можна
    //    надіслати ще раз із того самого вікна
    const sent = await issuePasswordCode(created, "verify");

    return NextResponse.json(
      { message: "Pomyślna rejestracja", codeSent: sent.ok },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error [REGISTER]", error);
    return NextResponse.json({ message: "Błąd serwera" }, { status: 500 });
  }
}
