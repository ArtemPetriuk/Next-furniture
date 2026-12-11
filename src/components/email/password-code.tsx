import * as React from "react";
import { EmailLayout, emailNote, emailText } from "./email-layout";

interface PasswordCodeEmailProps {
  code: string;
  expiresInMinutes: number;
  /** change — зміна в профілі, reset — «Nie pamiętasz hasła?» у вікні входу */
  purpose?: "change" | "reset";
}

const COPY = {
  change: {
    title: "Kod do zmiany hasła 🔐",
    intro:
      "Otrzymaliśmy prośbę o zmianę hasła do Twojego konta. Wpisz ten kod w profilu:",
  },
  reset: {
    title: "Kod do odzyskania hasła 🔑",
    intro:
      "Otrzymaliśmy prośbę o ustawienie nowego hasła do Twojego konta. Wpisz ten kod w oknie logowania:",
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
      Kod jest ważny przez {expiresInMinutes} minut. Jeśli to nie Ty prosiłeś o
      zmianę hasła, zignoruj tę wiadomość — Twoje hasło pozostanie bez zmian.
    </p>
  </EmailLayout>
);
