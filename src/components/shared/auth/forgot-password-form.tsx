"use client";

import React from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Requirement } from "@/components/shared/password-field";
import {
  PASSWORD_CODE_RESEND_SECONDS,
  PASSWORD_CODE_TTL_MINUTES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  validateNewPassword,
} from "@/lib/password-change";

/**
 * «Nie pamiętasz hasła?» у вікні входу: e-mail → код із листа + новий пароль
 * → одразу входимо з новим паролем.
 */

interface Props {
  defaultEmail?: string;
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
    message: data.message as string | undefined,
    email: data.email as string | undefined,
  };
};

export const ForgotPasswordForm: React.FC<Props> = ({
  defaultEmail = "",
  onBack,
  onClose,
}) => {
  const [step, setStep] = React.useState<"email" | "verify">("email");
  const [email, setEmail] = React.useState(defaultEmail);
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  const emailInputRef = React.useRef<HTMLInputElement>(null);
  const codeInputRef = React.useRef<HTMLInputElement>(null);

  // Зворотний відлік до повторної відправки коду
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  React.useEffect(() => {
    (step === "verify" ? codeInputRef : emailInputRef).current?.focus();
  }, [step]);

  const sendCode = async () => {
    setSending(true);
    try {
      const { ok, message } = await postJson("/api/auth/password-reset/code", {
        email: email.trim(),
      });
      if (!ok) {
        toast.error(message ?? "Nie udało się wysłać kodu");
        return;
      }
      setStep("verify");
      setCooldown(PASSWORD_CODE_RESEND_SECONDS);
    } catch {
      toast.error("Nie udało się wysłać kodu");
    } finally {
      setSending(false);
    }
  };

  const resetPassword = async () => {
    if (!/^\d{6}$/.test(code)) {
      return toast.error("Wpisz 6-cyfrowy kod z e-maila");
    }
    const passwordError = validateNewPassword(password);
    if (passwordError) return toast.error(passwordError);
    if (password !== confirmPassword) {
      return toast.error("Hasła nie pasują do siebie");
    }

    setSaving(true);
    try {
      const result = await postJson("/api/auth/password-reset", {
        email: email.trim(),
        code,
        password,
      });
      if (!result.ok) {
        toast.error(result.message ?? "Nie udało się zmienić hasła");
        setSaving(false);
        return;
      }

      const login = await signIn("credentials", {
        email: result.email ?? email.trim(),
        password,
        redirect: false,
      });
      if (!login?.ok) {
        toast.success("Hasło zostało zmienione. Zaloguj się nowym hasłem.");
        onBack(result.email ?? email.trim());
        return;
      }

      toast.success("Hasło zostało zmienione. Jesteś zalogowany 🔐");
      onClose?.();
      window.location.reload();
    } catch {
      toast.error("Nie udało się zmienić hasła");
      setSaving(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "email") sendCode();
    else if (!saving) resetPassword();
  };

  const lengthOk = password.length >= PASSWORD_MIN_LENGTH;
  const matchOk = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit}>
      <button
        type="button"
        onClick={() => onBack(email.trim())}
        className="-mb-1 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-gray-500 transition-colors hover:text-gray-800"
      >
        <ArrowLeft size={16} aria-hidden />
        Wróć do logowania
      </button>

      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <KeyRound size={22} aria-hidden />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Nie pamiętasz hasła?</h2>
          <p className="text-gray-400">
            {step === "email"
              ? "Podaj e-mail konta — wyślemy na niego kod do ustawienia nowego hasła."
              : "Wpisz kod z e-maila i ustaw nowe hasło."}
          </p>
        </div>
      </div>

      {step === "email" ? (
        <>
          <Input
            ref={emailInputRef}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            aria-label="Email"
          />
          <Button
            type="submit"
            loading={sending}
            className="h-12 text-base font-bold"
          >
            Wyślij kod
          </Button>
        </>
      ) : (
        <>
          <p className="flex items-start gap-2 rounded-2xl border border-violet-100 bg-violet-50/50 p-3 text-sm leading-relaxed text-violet-800">
            <MailCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              Jeśli konto z adresem <b className="break-all">{email.trim()}</b>{" "}
              istnieje, wysłaliśmy na nie kod. Jest ważny{" "}
              {PASSWORD_CODE_TTL_MINUTES} minut — sprawdź też folder spam.{" "}
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setCode("");
                }}
                className="font-semibold underline underline-offset-2 hover:text-violet-900"
              >
                Zmień adres
              </button>
            </span>
          </p>

          <div className="space-y-1">
            <label
              htmlFor="reset-code"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Kod z e-maila
            </label>
            <Input
              id="reset-code"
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

          <div className="space-y-1">
            <label
              htmlFor="reset-password"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Nowe hasło
            </label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                maxLength={PASSWORD_MAX_LENGTH}
                className="h-11 rounded-xl pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ukryj hasło" : "Pokaż hasło"}
                aria-pressed={showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reset-password-confirm"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Powtórz hasło
            </label>
            <Input
              id="reset-password-confirm"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              className="h-11 rounded-xl"
            />
          </div>

          <ul className="space-y-1 text-xs">
            <Requirement ok={lengthOk}>
              Co najmniej {PASSWORD_MIN_LENGTH} znaków
            </Requirement>
            <Requirement ok={matchOk}>Hasła są takie same</Requirement>
          </ul>

          <Button
            type="submit"
            loading={saving}
            className="h-12 text-base font-bold"
          >
            Ustaw nowe hasło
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
        </>
      )}
    </form>
  );
};
