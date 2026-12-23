import * as React from "react";
import type { PasswordCodePurpose } from "@/lib/password-code";
import { EmailLayout, emailNote, emailText } from "./email-layout";

interface PasswordCodeEmailProps {
  code: string;
  expiresInMinutes: number;
  /** change — зміна в профілі, reset — «Nie pamiętasz hasła?», verify — реєстрація */
  purpose?: PasswordCodePurpose;
}

const PASSWORD_NOTE =
  "Jeśli to nie Ty prosiłeś o zmianę hasła, zignoruj tę wiadomość — Twoje hasło pozostanie bez zmian.";

const COPY: Record<
  PasswordCodePurpose,
  { title: string; intro: string; note: string }
> = {
  change: {
    title: "Kod do zmiany hasła 🔐",
    intro:
      "Otrzymaliśmy prośbę o zmianę hasła do Twojego konta. Wpisz ten kod w profilu:",
    note: PASSWORD_NOTE,
  },
  reset: {
    title: "Kod do odzyskania hasła 🔑",
    intro:
      "Otrzymaliśmy prośbę o ustawienie nowego hasła do Twojego konta. Wpisz ten kod w oknie logowania:",
    note: PASSWORD_NOTE,
  },
  verify: {
    title: "Potwierdź swój adres e-mail ✉️",
    intro:
      "Dziękujemy za założenie konta w Next Furniture. Wpisz ten kod w oknie rejestracji:",
    note: "Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość. Bez kodu nikt się na nie nie zaloguje.",
  },
};

export const PasswordCodeEmail: React.FC<PasswordCodeEmailProps> = ({
  code,
  expiresInMinutes,
  purpose = "change",
}) => (
  <EmailLayout title={COPY[purpose].title}>
    <p style={emailText}>{COPY[purpose].intro}</p>

    <div
      style={{
        backgroundColor: "#f5f3ff",
        border: "1px solid #ddd6fe",
        borderRadius: "8px",
        padding: "20px",
        marginBottom: "20px",
        textAlign: "center",
      }}
    >
      <span
        style={{
          fontSize: "34px",
          fontWeight: "bold",
          letterSpacing: "10px",
          color: "#6366f1",
          fontFamily: "'Courier New', monospace",
        }}
      >
        {code}
      </span>
    </div>

    <p style={emailNote}>
      Kod jest ważny przez {expiresInMinutes} minut. {COPY[purpose].note}
    </p>
  </EmailLayout>
);
