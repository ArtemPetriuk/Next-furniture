import nodemailer, { Transporter } from "nodemailer";
import { Resend } from "resend";

/**
 * Відправка листів.
 *
 * Основний канал — Gmail SMTP (GMAIL_USER + GMAIL_APP_PASSWORD): доходить
 * на будь-яку адресу. Пароль — це «пароль застосунку» Google, а не пароль
 * від пошти.
 *
 * Якщо змінних Gmail немає — запасний канал Resend із тестовою адресою
 * onboarding@resend.dev. Він доставляє листи ЛИШЕ на пошту власника
 * акаунта Resend, тому годиться тільки для розробки.
 */

const SENDER_NAME = "Next Furniture";

type MailInput = {
  to: string;
  subject: string;
  html: string;
};

let gmailTransporter: Transporter | null = null;

const getGmailTransporter = (): Transporter | null => {
  const user = process.env.GMAIL_USER;
  // Google показує пароль застосунку групами через пробіл — прибираємо їх
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;

  gmailTransporter ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  return gmailTransporter;
};

/** Надсилає лист; кидає помилку, якщо його не вдалося відправити. */
export async function sendMail({ to, subject, html }: MailInput) {
  const gmail = getGmailTransporter();

  if (gmail) {
    await gmail.sendMail({
      from: { name: SENDER_NAME, address: process.env.GMAIL_USER as string },
      to,
      subject,
      html,
    });
    return;
  }

  // Resend не кидає помилку сам, а повертає її в полі error
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: `${SENDER_NAME} <onboarding@resend.dev>`,
    to,
    subject,
    html,
  });
  if (error) {
    throw new Error(`Resend: ${error.message}`);
  }
}
