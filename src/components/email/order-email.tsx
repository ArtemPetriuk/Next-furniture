/* eslint-disable @next/next/no-img-element -- у листах потрібен звичайний <img>: next/image поштовик не відкриє */
import * as React from "react";
import {
  EMAIL_COLORS as C,
  EmailButton,
  EmailLayout,
  absoluteUrl,
  canEmbedImages,
  getSiteUrl,
} from "./email-layout";
import {
  OrderLine,
  OrderSummary,
  formatPLN,
  formatSignedPLN,
  deliveryRow,
} from "@/lib/order-summary";
import { PAYMENT_WINDOW_MINUTES } from "@/lib/order-status";

/**
 * Лист про замовлення у двох варіантах:
 *  - "created" — одразу після оформлення, з кнопкою оплати;
 *  - "paid"    — після підтвердження оплати від Stripe (вебхук).
 */

export type OrderEmailProps = {
  variant: "created" | "paid";
  orderId: number;
  createdAt: Date;
  fullName: string;
  phone: string;
  address: string;
  summary: OrderSummary;
  /** Лише для "created": посилання на сторінку оплати Stripe. */
  paymentUrl?: string;
  /** Чи є в покупця акаунт — тоді ведемо в історію замовлень. */
  hasAccount?: boolean;
};

const COPY = {
  created: {
    badge: "Oczekuje na płatność",
    badgeBg: "#fef3c7",
    badgeFg: "#b45309",
    title: (name: string) => `Dziękujemy za zamówienie, ${name}!`,
    lead: "Zarezerwowaliśmy dla Ciebie wybrane meble. Opłać zamówienie, a od razu zaczniemy je przygotowywać.",
    preheader: (id: number, total: string) =>
      `Zamówienie #${id} na ${total} czeka na płatność.`,
  },
  paid: {
    badge: "Opłacone",
    badgeBg: "#d1fae5",
    badgeFg: "#047857",
    title: (name: string) => `Płatność przyjęta, ${name}!`,
    lead: "Dziękujemy! Twoje zamówienie jest opłacone i już zaczynamy je kompletować.",
    preheader: (id: number, total: string) =>
      `Otrzymaliśmy ${total} za zamówienie #${id}. Przygotowujemy je do wysyłki.`,
  },
} as const;

export const OrderEmail: React.FC<OrderEmailProps> = ({
  variant,
  orderId,
  createdAt,
  fullName,
  phone,
  address,
  summary,
  paymentUrl,
  hasAccount,
}) => {
  const copy = COPY[variant];
  const firstName = fullName.trim().split(/\s+/)[0] || "";
  const total = formatPLN(summary.total);
  const date = createdAt.toLocaleDateString("pl-PL", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <EmailLayout preheader={copy.preheader(orderId, total)}>
      {/* Статус + привітання */}
      <div style={{ textAlign: "center" }}>
        <span
          style={{
            display: "inline-block",
            padding: "6px 14px",
            borderRadius: "999px",
            backgroundColor: copy.badgeBg,
            color: copy.badgeFg,
            fontSize: "12px",
            fontWeight: 800,
            letterSpacing: "1px",
            textTransform: "uppercase",
          }}
        >
          {copy.badge}
        </span>
        <h1
          style={{
            margin: "18px 0 10px",
            fontSize: "26px",
            lineHeight: "1.25",
            fontWeight: 800,
            color: C.text,
          }}
        >
          {copy.title(firstName)}
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: "16px",
            lineHeight: "1.6",
            color: C.muted,
          }}
        >
          {copy.lead}
        </p>
        <p style={{ margin: "14px 0 0", fontSize: "14px", color: C.faint }}>
          Zamówienie <b style={{ color: C.text }}>#{orderId}</b> · {date}
        </p>
      </div>

      {variant === "created" && paymentUrl && (
        <div style={{ margin: "28px 0 0", textAlign: "center" }}>
          <EmailButton href={paymentUrl}>
            Opłać zamówienie · {total}
          </EmailButton>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: "13px",
              lineHeight: "1.5",
              color: C.faint,
            }}
          >
            Link do bezpiecznej płatności Stripe jest ważny przez{" "}
            {PAYMENT_WINDOW_MINUTES} minut. Po tym czasie zamówienie zostanie
            anulowane.
            <br />
            Jeśli już zapłaciłeś, zignoruj ten przycisk.
          </p>
        </div>
      )}

      <SectionTitle>Twoje zamówienie</SectionTitle>
      <ItemsTable summary={summary} />

      <SectionTitle>Adres dostawy</SectionTitle>
      <div
        style={{
          backgroundColor: C.soft,
          borderRadius: "14px",
          padding: "16px 18px",
          fontSize: "15px",
          lineHeight: "1.6",
          color: C.muted,
        }}
      >
        <b style={{ color: C.text }}>{fullName}</b>
        <br />
        {address}
        <br />
        tel. {phone}
      </div>

      {variant === "paid" && (
        <>
          <SectionTitle>Co dalej?</SectionTitle>
          <NextSteps />
          {getSiteUrl() && (
            <div style={{ marginTop: "28px", textAlign: "center" }}>
              <EmailButton
                href={absoluteUrl(hasAccount ? "/profile" : "/")}
                color={C.text}
              >
                {hasAccount ? "Zobacz swoje zamówienia" : "Odwiedź nasz sklep"}
              </EmailButton>
            </div>
          )}
        </>
      )}

      <p
        style={{
          margin: "28px 0 0",
          fontSize: "13px",
          lineHeight: "1.6",
          color: C.faint,
          textAlign: "center",
        }}
      >
        Masz pytania? Po prostu odpowiedz na tę wiadomość — chętnie pomożemy.
      </p>
    </EmailLayout>
  );
};

/* ------------------------------------------------------------------ */

const SectionTitle: React.FC<React.PropsWithChildren> = ({ children }) => (
  <h2
    style={{
      margin: "32px 0 12px",
      paddingBottom: "10px",
      borderBottom: `1px solid ${C.border}`,
      fontSize: "13px",
      fontWeight: 800,
      letterSpacing: "1.5px",
      textTransform: "uppercase",
      color: C.faint,
    }}
  >
    {children}
  </h2>
);

const ItemsTable: React.FC<{ summary: OrderSummary }> = ({ summary }) => (
  <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
    <tbody>
      {summary.lines.map((line) => (
        <ItemRow key={line.key} line={line} />
      ))}

      {/* Підсумки */}
      <tr>
        <td colSpan={2} style={{ paddingTop: "14px" }}>
          <table
            role="presentation"
            width="100%"
            cellPadding={0}
            cellSpacing={0}
            style={{ fontSize: "14px", color: C.muted }}
          >
            <tbody>
              <TotalRow label={`Produkty (${summary.unitsCount} szt.)`}>
                {formatPLN(summary.itemsSubtotal)}
              </TotalRow>
              {summary.charges.map((charge, i) => (
                <TotalRow key={i} label={charge.name}>
                  {formatSignedPLN(charge.amount)}
                </TotalRow>
              ))}
              <TotalRow label={deliveryRow(summary).label}>
                {deliveryRow(summary).free ? (
                  <span style={{ color: "#059669", fontWeight: 700 }}>
                    Gratis
                  </span>
                ) : (
                  deliveryRow(summary).value
                )}
              </TotalRow>
              <tr>
                <td
                  style={{
                    paddingTop: "12px",
                    borderTop: `1px dashed ${C.border}`,
                    fontSize: "16px",
                    fontWeight: 700,
                    color: C.text,
                  }}
                >
                  Razem
                </td>
                <td
                  align="right"
                  style={{
                    paddingTop: "12px",
                    borderTop: `1px dashed ${C.border}`,
                    fontSize: "22px",
                    fontWeight: 800,
                    color: C.text,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formatPLN(summary.total)}
                </td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
);

const ItemRow: React.FC<{ line: OrderLine }> = ({ line }) => {
  const details = [
    line.variant ?? "Standard",
    line.color?.name,
    line.quantity > 1
      ? `${line.quantity} × ${formatPLN(line.unitPrice)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <tr>
      <td style={{ padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
        <table role="presentation" cellPadding={0} cellSpacing={0}>
          <tbody>
            <tr>
              {canEmbedImages() && line.imageUrl && (
                <td
                  style={{
                    width: "72px",
                    paddingRight: "14px",
                    verticalAlign: "middle",
                  }}
                >
                  <img
                    src={absoluteUrl(line.imageUrl)}
                    alt={line.name}
                    width={72}
                    height={72}
                    style={{
                      display: "block",
                      width: "72px",
                      height: "72px",
                      objectFit: "cover",
                      borderRadius: "12px",
                      backgroundColor: C.page,
                      border: 0,
                    }}
                  />
                </td>
              )}
              <td style={{ verticalAlign: "middle" }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: "15px",
                    fontWeight: 700,
                    color: C.text,
                  }}
                >
                  {line.name}
                </p>
                <p
                  style={{
                    margin: "3px 0 0",
                    fontSize: "13px",
                    color: C.muted,
                  }}
                >
                  {details}
                </p>
                {line.additions.length > 0 && (
                  <p
                    style={{
                      margin: "3px 0 0",
                      fontSize: "12px",
                      color: C.faint,
                    }}
                  >
                    + {line.additions.map((a) => a.name).join(", ")}
                  </p>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </td>
      <td
        align="right"
        style={{
          padding: "10px 0 10px 12px",
          borderBottom: `1px solid ${C.border}`,
          verticalAlign: "middle",
          fontSize: "15px",
          fontWeight: 700,
          color: C.text,
          whiteSpace: "nowrap",
        }}
      >
        {formatPLN(line.lineTotal)}
      </td>
    </tr>
  );
};

const TotalRow: React.FC<React.PropsWithChildren<{ label: string }>> = ({
  label,
  children,
}) => (
  <tr>
    <td style={{ padding: "3px 0" }}>{label}</td>
    <td align="right" style={{ padding: "3px 0", whiteSpace: "nowrap" }}>
      {children}
    </td>
  </tr>
);

const STEPS = [
  ["Kompletujemy zamówienie", "Sprawdzamy i starannie pakujemy każdy mebel."],
  [
    "Ustalamy termin dostawy",
    "Zadzwonimy, aby wybrać dogodny dla Ciebie dzień.",
  ],
  [
    "Dostawa do domu",
    "Wnosimy meble, a jeśli zamówiłeś montaż — skręcamy je na miejscu.",
  ],
] as const;

const NextSteps = () => (
  <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
    <tbody>
      {STEPS.map(([title, text], i) => (
        <tr key={title}>
          <td style={{ width: "40px", padding: "8px 0", verticalAlign: "top" }}>
            <div
              style={{
                width: "28px",
                height: "28px",
                lineHeight: "28px",
                borderRadius: "999px",
                backgroundColor: i === 0 ? C.primary : "#ede9fe",
                color: i === 0 ? "#ffffff" : C.primary,
                fontSize: "13px",
                fontWeight: 800,
                textAlign: "center",
              }}
            >
              {i + 1}
            </div>
          </td>
          <td style={{ padding: "8px 0", verticalAlign: "top" }}>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: "15px",
                fontWeight: 700,
                color: C.text,
              }}
            >
              {title}
            </p>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "14px",
                lineHeight: "1.5",
                color: C.muted,
              }}
            >
              {text}
            </p>
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);
