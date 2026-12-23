import { randomInt } from "crypto";
import { compare, hash } from "bcryptjs";
import prisma from "@prisma/prisma-client";
import { sendPasswordChangedEmail, sendPasswordCodeEmail } from "@/lib/mail";
import {
  PASSWORD_CODE_MAX_ATTEMPTS,
  PASSWORD_CODE_RESEND_SECONDS,
  PASSWORD_CODE_TTL_MINUTES,
} from "@/lib/password-change";

/**
 * Одноразовий 6-значний код, який приходить на пошту акаунта.
 * Спільний для зміни пароля в профілі, відновлення з вікна входу
 * й підтвердження адреси після реєстрації: в усіх випадках код доводить,
 * що людина має доступ до цієї пошти.
 */

export type PasswordCodePurpose = "change" | "reset" | "verify";

type Failure = { ok: false; status: number; message: string };

export async function issuePasswordCode(
  user: { id: number; email: string },
  purpose: PasswordCodePurpose,
): Promise<{ ok: true } | Failure> {
  // Не частіше, ніж раз на хвилину (захист від спаму на пошту)
  const existing = await prisma.verificationCode.findUnique({
    where: { userId: user.id },
    select: { createdAt: true },
  });
  if (existing) {
    const secondsSince = (Date.now() - existing.createdAt.getTime()) / 1000;
    if (secondsSince < PASSWORD_CODE_RESEND_SECONDS) {
      return {
        ok: false,
        status: 429,
        message: `Kod został już wysłany. Spróbuj ponownie za ${Math.ceil(
          PASSWORD_CODE_RESEND_SECONDS - secondsSince,
        )} s.`,
      };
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
    await sendPasswordCodeEmail(
      user.email,
      code,
      PASSWORD_CODE_TTL_MINUTES,
      purpose,
    );
  } catch (error) {
    console.error("[PASSWORD_CODE] Email error", error);
    // Лист не дійшов — код недійсний, щоб можна було одразу спробувати знову
    await prisma.verificationCode.deleteMany({ where: { userId: user.id } });
    return {
      ok: false,
      status: 502,
      message: "Nie udało się wysłać e-maila. Spróbuj ponownie później.",
    };
  }

  return { ok: true };
}

export const CODE_EXPIRED_MESSAGE = "Kod wygasł. Wyślij nowy kod.";

/** Звіряє код і рахує спробу. Сам код не видаляє — це робить той, хто викликав. */
async function checkCode(
  userId: number,
  code: string,
): Promise<{ ok: true; email: string } | Failure> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, verificationCode: true },
  });

  const record = user?.verificationCode;
  const ttlMs = PASSWORD_CODE_TTL_MINUTES * 60 * 1000;
  if (!user || !record || Date.now() - record.createdAt.getTime() > ttlMs) {
    return { ok: false, status: 400, message: CODE_EXPIRED_MESSAGE };
  }

  // Кожна спроба «старить» код (ліміт спроб без окремої колонки).
  // Умова по createdAt робить це атомарно: паралельні запити не обійдуть ліміт.
  const attemptPenaltyMs = ttlMs / PASSWORD_CODE_MAX_ATTEMPTS;
  const agedCreatedAt = new Date(record.createdAt.getTime() - attemptPenaltyMs);
  const { count } = await prisma.verificationCode.updateMany({
    where: { userId: user.id, createdAt: record.createdAt },
    data: { createdAt: agedCreatedAt },
  });
  if (count === 0) {
    return { ok: false, status: 429, message: "Spróbuj ponownie za chwilę" };
  }

  if (!(await compare(code, record.code))) {
    const remaining = Math.max(
      0,
      Math.floor(
        (ttlMs - (Date.now() - agedCreatedAt.getTime())) / attemptPenaltyMs,
      ),
    );
    return {
      ok: false,
      status: 400,
      message:
        remaining > 0
          ? `Nieprawidłowy kod. Pozostało prób: ${remaining}`
          : "Nieprawidłowy kod. Wyślij nowy kod.",
    };
  }

  return { ok: true, email: user.email };
}

/**
 * Перевіряє код і, якщо він правильний, ставить новий пароль.
 * Пароль має бути вже перевірений validateNewPassword.
 */
export async function setPasswordWithCode(
  userId: number,
  code: string,
  password: string,
): Promise<{ ok: true; email: string } | Failure> {
  const result = await checkCode(userId, code);
  if (!result.ok) return result;

  const passwordHash = await hash(password, 10);

  // Новий пароль і видалення коду — разом (код одноразовий).
  // Код прийшов на пошту, тож адресу заодно підтверджено.
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { password: passwordHash, verified: new Date() },
    }),
    prisma.verificationCode.delete({ where: { userId } }),
  ]);

  await sendPasswordChangedEmail(result.email);

  return result;
}

/** Підтверджує адресу після реєстрації кодом із листа. */
export async function verifyEmailWithCode(
  userId: number,
  code: string,
): Promise<{ ok: true; email: string } | Failure> {
  const result = await checkCode(userId, code);
  if (!result.ok) return result;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { verified: new Date() },
    }),
    prisma.verificationCode.delete({ where: { userId } }),
  ]);

  return result;
}

/**
 * Акаунт за e-mail і паролем — для кроку підтвердження пошти, коли сесії
 * ще немає. Без пароля чужу адресу не можна ні засипати листами, ні
 * підтвердити.
 */
export async function findUserByCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, password: true, verified: true },
  });
  if (!user?.password || !(await compare(password, user.password))) return null;
  return { id: user.id, email: user.email, verified: user.verified };
}

/**
 * Пошук акаунта за e-mail із форми «Nie pamiętasz hasła?».
 * Реєстрація зберігає адресу як є, тож спершу точний збіг, а без нього —
 * збіг без урахування регістру, лише якщо такий акаунт один.
 */
export async function findUserByEmailForReset(email: string) {
  const exact = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true },
  });
  if (exact) return exact;

  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true },
    take: 2,
  });
  return matches.length === 1 ? matches[0] : null;
}
