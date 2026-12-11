import { render } from "@react-email/render";
import { Order } from "@prisma/client";
import { OrderEmail } from "@/components/email/order-email";
import { PasswordCodeEmail } from "@/components/email/password-code";
import { PasswordChangedEmail } from "@/components/email/password-changed";
import { formatPLN, parseOrderSummary } from "@/lib/order-summary";
import { sendMail } from "./mailer";

type OrderForEmail = Pick<
  Order,
  | "id"
  | "email"
  | "fullName"
  | "phone"
  | "address"
  | "items"
  | "totalAmount"
  | "createdAt"
  | "userId"
>;

const renderOrderEmail = (
  order: OrderForEmail,
  variant: "created" | "paid",
  paymentUrl?: string,
) =>
  render(
    <OrderEmail
      variant={variant}
      orderId={order.id}
      createdAt={order.createdAt}
      fullName={order.fullName}
      phone={order.phone}
      address={order.address}
      summary={parseOrderSummary(order)}
      paymentUrl={paymentUrl}
      hasAccount={order.userId != null}
    />,
  );

/** Лист одразу після оформлення — з кнопкою оплати. Помилку лише логуємо. */
export async function sendOrderCreatedEmail(
  order: OrderForEmail,
  paymentUrl: string,
) {
  try {
    await sendMail({
      to: order.email,
      subject: `Next Furniture | Zamówienie #${order.id} czeka na płatność`,
      html: await renderOrderEmail(order, "created", paymentUrl),
    });
  } catch (err) {
    // Лист не повинен ламати оформлення замовлення
    console.error("[BŁĄD EMAIL] order created", err);
  }
}

/** Лист після оплати (вебхук Stripe). Помилку лише логуємо. */
export async function sendOrderPaidEmail(order: OrderForEmail) {
  try {
    await sendMail({
      to: order.email,
      subject: `Next Furniture | Płatność przyjęta — zamówienie #${order.id} (${formatPLN(order.totalAmount)})`,
      html: await renderOrderEmail(order, "paid"),
    });
  } catch (err) {
    console.error("[BŁĄD EMAIL] order paid", err);
  }
}

/** Кидає помилку, якщо лист не відправлено: без коду змінити пароль не можна. */
export async function sendPasswordCodeEmail(
  email: string,
  code: string,
  expiresInMinutes: number,
  purpose: "change" | "reset" = "change",
) {
  const html = await render(
    <PasswordCodeEmail
      code={code}
      expiresInMinutes={expiresInMinutes}
      purpose={purpose}
    />,
  );

  await sendMail({
    to: email,
    subject: `Next Furniture | ${
      purpose === "reset" ? "Kod do odzyskania hasła" : "Kod do zmiany hasła"
    }: ${code}`,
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
