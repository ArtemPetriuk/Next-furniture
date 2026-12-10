import { render } from "@react-email/render";
import { OrderSuccessEmail } from "@/components/email/order-success";
import { PasswordCodeEmail } from "@/components/email/password-code";
import { PasswordChangedEmail } from "@/components/email/password-changed";
import { sendMail } from "./mailer";

export async function sendOrderCreatedEmail(
  email: string,
  orderId: number,
  totalAmount: number,
  paymentUrl: string
) {
  try {
    const emailHtml = await render(
      <OrderSuccessEmail
        orderId={orderId}
        totalAmount={totalAmount}
        paymentUrl={paymentUrl}
      />
    );

    await sendMail({
      to: email,
      subject: `Next Furniture | Zamówienie #${orderId}`,
      html: emailHtml,
    });
  } catch (err) {
    // Лист не повинен ламати оформлення замовлення
    console.error("[BŁĄD EMAIL]", err);
  }
}

/** Кидає помилку, якщо лист не відправлено: без коду змінити пароль не можна. */
export async function sendPasswordCodeEmail(
  email: string,
  code: string,
  expiresInMinutes: number
) {
  const html = await render(
    <PasswordCodeEmail code={code} expiresInMinutes={expiresInMinutes} />
  );

  await sendMail({
    to: email,
    subject: `Next Furniture | Kod do zmiany hasła: ${code}`,
    html,
  });
}

/** Повідомлення після зміни пароля; помилку лише логуємо. */
export async function sendPasswordChangedEmail(email: string) {
  try {
    const changedAt = new Date().toLocaleString("pl-PL", {
      timeZone: "Europe/Warsaw",
      dateStyle: "long",
      timeStyle: "short",
    });
    const html = await render(<PasswordChangedEmail changedAt={changedAt} />);

    await sendMail({
      to: email,
      subject: "Next Furniture | Hasło zostało zmienione",
      html,
    });
  } catch (err) {
    console.error("[BŁĄD EMAIL] password changed", err);
  }
}
