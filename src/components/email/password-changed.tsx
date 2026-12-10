import * as React from "react";
import { EmailLayout, emailNote, emailText } from "./email-layout";

interface PasswordChangedEmailProps {
  changedAt: string;
}

export const PasswordChangedEmail: React.FC<PasswordChangedEmailProps> = ({
  changedAt,
}) => (
  <EmailLayout title="Hasło zostało zmienione ✅">
    <p style={emailText}>
      Hasło do Twojego konta Next Furniture zostało zmienione ({changedAt}).
    </p>

    <p style={emailNote}>
      Jeśli to nie Ty zmieniłeś hasło, natychmiast skontaktuj się z nami.
    </p>
  </EmailLayout>
);
