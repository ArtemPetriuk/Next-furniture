"use client";

import React from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PASSWORD_CODE_RESEND_SECONDS,
  PASSWORD_CODE_TTL_MINUTES,
} from "@/lib/password-change";

/**
 * Підтвердження пошти кодом: після реєстрації або під час входу в акаунт,
 * адресу якого ще не підтверджено. Правильний код одразу входить в акаунт.
 */

export interface PendingVerification {
  email: string;
  password: string;
  /** false — лист не вдалося надіслати, код треба запросити ще раз */
  codeSent: boolean;
}

interface Props extends PendingVerification {
  onBack: (email: string) => void;
  onClose?: () => void;
}

const postJson = async (url: string, body: unknown) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    message: data.message as string | undefined,
  };
};

export const requestVerificationCode = (email: string, password: string) =>
  postJson("/api/auth/verify-email/code", { email, password });

export const VerifyEmailForm: React.FC<Props> = ({
  email,
  password,
  codeSent,
  onBack,
  onClose,
}) => {
  const [code, setCode] = React.useState("");
  const [sent, setSent] = React.useState(codeSent);
  const [sending, setSending] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(
    codeSent ? PASSWORD_CODE_RESEND_SECONDS : 0,
  );
  const codeInputRef = React.useRef<HTMLInputElement>(null);

  // Зворотний відлік до повторної відправки коду
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  React.useEffect(() => {
    codeInputRef.current?.focus();
  }, []);

  const sendCode = async () => {
    setSending(true);
    try {
      const { ok, message } = await requestVerificationCode(email, password);
      if (!ok) {
        toast.error(message ?? "Nie udało się wysłać kodu");
        return;
      }
      toast.success("Kod został wysłany");
      setSent(true);
      setCode("");
      setCooldown(PASSWORD_CODE_RESEND_SECONDS);
    } catch {
      toast.error("Nie udało się wysłać kodu");
    } finally {
      setSending(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!/^\d{6}$/.test(code)) {
      toast.error("Wpisz 6-cyfrowy kod z e-maila");
      return;
    }

    setSaving(true);
    try {
      const { ok, message } = await postJson("/api/auth/verify-email", {
        email,
        password,
        code,
      });
      if (!ok) {
        toast.error(message ?? "Nie udało się potwierdzić adresu");
        setSaving(false);
        return;
      }

      const login = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!login?.ok) {
        toast.success("Adres potwierdzony. Możesz się zalogować.");
        onBack(email);
        return;
      }

      toast.success("Adres potwierdzony. Jesteś zalogowany");
      onClose?.();
      window.location.reload();
    } catch {
      toast.error("Nie udało się potwierdzić adresu");
      setSaving(false);
    }
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit}>
      <button
        type="button"
        onClick={() => onBack(email)}
        className="-mb-1 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-gray-500 transition-colors hover:text-gray-800"
      >
        <ArrowLeft size={16} aria-hidden />
        Wróć do logowania
      </button>

      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <MailCheck size={22} aria-hidden />
        </div>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold">Potwierdź e-mail</h2>
          <p className="text-gray-400">
            {sent ? (
              <>
                Kod wysłaliśmy na{" "}
                <b className="break-words text-gray-600">{email}</b>. Jest ważny{" "}
                {PASSWORD_CODE_TTL_MINUTES} minut. Sprawdź też folder spam.
              </>
            ) : (
              <>
                Konto jest gotowe, ale nie udało się wysłać kodu na{" "}
                <b className="break-words text-gray-600">{email}</b>. Spróbuj
                wysłać go ponownie.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="verify-code"
          className="ml-1 text-xs font-bold uppercase text-gray-400"
        >
          Kod z e-maila
        </label>
        <Input
          id="verify-code"
          ref={codeInputRef}
          value={code}
          onChange={(e) =>
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          className="h-11 rounded-xl text-center font-mono text-lg tracking-[0.5em]"
        />
      </div>

      <Button
        type="submit"
        loading={saving}
        className="h-12 text-base font-bold"
      >
        Potwierdź
      </Button>

      <button
        type="button"
        onClick={sendCode}
        disabled={cooldown > 0 || sending}
        className="text-center text-sm font-medium text-violet-600 hover:text-violet-700 disabled:cursor-not-allowed disabled:text-gray-400"
      >
        {cooldown > 0
          ? `Nie dostałeś kodu? Wyślij ponownie za ${cooldown} s`
          : "Nie dostałeś kodu? Wyślij ponownie"}
      </button>
    </form>
  );
};
