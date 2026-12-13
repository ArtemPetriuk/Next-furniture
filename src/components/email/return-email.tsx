import * as React from "react";
import {
  EMAIL_COLORS,
  EmailButton,
  EmailLayout,
  emailNote,
  emailText,
  getSiteUrl,
} from "./email-layout";
import { formatPLN } from "@/lib/order-summary";
import type { ReturnItem } from "@/lib/returns";
import { STORE } from "@/lib/store-info";

export type ReturnEmailVariant =
  | "requested"
  | "accepted"
  | "rejected"
  | "refunded";

interface Props {
  variant: ReturnEmailVariant;
  returnId: number;
  orderId: number;
  fullName: string;
  items: ReturnItem[];
  amount: number;
  deliveryRefund: number;
  adminNote?: string | null;
}

const COPY: Record<
  ReturnEmailVariant,
  { title: string; preheader: (p: Props) => string }
> = {
  requested: {
    title: "Otrzymaliśmy zgłoszenie zwrotu",
    preheader: (p) =>
      `Zwrot #${p.returnId} do zamówienia #${p.orderId} czeka na sprawdzenie.`,
  },
  accepted: {
    title: "Zwrot przyjęty — odeślij meble",
    preheader: (p) => `Zwrot #${p.returnId}: odeślij meble w ciągu 14 dni.`,
  },
  rejected: {
    title: "Nie możemy przyjąć zwrotu",
    preheader: (p) =>
      `Zwrot #${p.returnId} do zamówienia #${p.orderId} został odrzucony.`,
  },
  refunded: {
    title: "Pieniądze zostały zwrócone",
    preheader: (p) =>
      `Zwróciliśmy ${formatPLN(p.amount)} za zwrot #${p.returnId}.`,
  },
};

const cell: React.CSSProperties = {
  padding: "10px 0",
  borderBottom: `1px solid ${EMAIL_COLORS.border}`,
  fontSize: "15px",
  color: EMAIL_COLORS.text,
};

export const ReturnEmail: React.FC<Props> = (props) => {
  const {
    variant,
    returnId,
    orderId,
    fullName,
    items,
    amount,
    deliveryRefund,
    adminNote,
  } = props;
  const firstName = fullName.split(" ")[0] || fullName;
  const siteUrl = getSiteUrl();

  return (
    <EmailLayout
      title={COPY[variant].title}
      preheader={COPY[variant].preheader(props)}
    >
      <p style={emailText}>
        {firstName},{" "}
        {variant === "requested" &&
          `dziękujemy za zgłoszenie zwrotu #${returnId} do zamówienia #${orderId}. Sprawdzimy je w ciągu 2 dni roboczych i odpiszemy e-mailem.`}
        {variant === "accepted" &&
          `przyjęliśmy zwrot #${returnId} do zamówienia #${orderId}. Odeślij meble w ciągu 14 dni na adres: ${STORE.address}. Dopisz na paczce numer zwrotu #${returnId}. Gdy meble do nas dotrą, zwrócimy pieniądze.`}
        {variant === "rejected" &&
          `niestety nie możemy przyjąć zwrotu #${returnId} do zamówienia #${orderId}.`}
        {variant === "refunded" &&
          `meble ze zwrotu #${returnId} dotarły do nas. Zwróciliśmy ${formatPLN(amount)} tą samą metodą płatności — środki pojawią się na koncie w ciągu kilku dni roboczych.`}
      </p>

      {variant === "rejected" && adminNote && (
        <p
          style={{
            ...emailText,
            padding: "14px 16px",
            borderRadius: "12px",
            backgroundColor: EMAIL_COLORS.soft,
            color: EMAIL_COLORS.text,
          }}
        >
          {adminNote}
        </p>
      )}

      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        style={{ marginBottom: "24px" }}
      >
        <tbody>
          {items.map((item) => (
            <tr key={item.lineIndex}>
              <td style={cell}>
                {item.name}
                {item.variant && (
                  <span style={{ color: EMAIL_COLORS.muted }}>
                    {" "}
                    · {item.variant}
                  </span>
                )}
              </td>
              <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>
                {item.quantity} × {formatPLN(item.unitPrice)}
              </td>
            </tr>
          ))}
          {deliveryRefund > 0 && (
            <tr>
              <td style={cell}>Zwrot kosztu dostawy</td>
              <td style={{ ...cell, textAlign: "right" }}>
                {formatPLN(deliveryRefund)}
              </td>
            </tr>
          )}
          <tr>
            <td style={{ ...cell, fontWeight: 800, borderBottom: 0 }}>
              Do zwrotu
            </td>
            <td
              style={{
                ...cell,
                fontWeight: 800,
                textAlign: "right",
                borderBottom: 0,
              }}
            >
              {formatPLN(amount)}
            </td>
          </tr>
        </tbody>
      </table>

      {siteUrl && variant !== "refunded" && (
        <EmailButton href={`${siteUrl}/profile`}>Moje zamówienia</EmailButton>
      )}

      <p style={{ ...emailNote, marginTop: "24px" }}>
        Pytania? Napisz do nas: {STORE.email}
      </p>
    </EmailLayout>
  );
};
