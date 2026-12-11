"use client";

import React from "react";
import { toast } from "sonner";
import { Check, CheckCircle2, Eye, EyeOff, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  PASSWORD_CODE_RESEND_SECONDS,
  PASSWORD_CODE_TTL_MINUTES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  validateNewPassword,
} from "@/lib/password-change";

/**
 * Поле «Hasło» у даних профілю.
 *
 * Поточний пароль ніколи не показується (у базі лише його хеш) — як на
 * професійних сайтах: маска «••••••••» і кнопка «Zmień». Зміна — через
 * 6-значний код із листа. Компонент стоїть усередині форми профілю, тому
 * в ньому немає власного <form>: усі кнопки type="button", Enter обробляємо вручну.
 */

interface Props {
  email: string;
  /** false — користувач увійшов через Google і ще не має пароля */
  hasPassword: boolean;
}

type Step = "idle" | "request" | "verify";

const postJson = async (url: string, body?: unknown) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, message: data.message as string | undefined };
};

const formatTime = (date: Date) =>
  date.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });

export const PasswordField: React.FC<Props> = ({
  email,
  hasPassword: initialHasPassword,
}) => {
  const [hasPassword, setHasPassword] = React.useState(initialHasPassword);
  const [step, setStep] = React.useState<Step>("idle");
  const [sending, setSending] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [showPassword, setShowPassword] = React.useState(false);
  const [changedAt, setChangedAt] = React.useState<Date | null>(null);

  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const codeInputRef = React.useRef<HTMLInputElement>(null);

  // Зворотний відлік до повторної відправки коду
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  React.useEffect(() => {
    if (step === "verify") codeInputRef.current?.focus();
  }, [step]);

  const close = () => {
    setStep("idle");
    setCode("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  };

  const sendCode = async () => {
    setSending(true);
    try {
      const { ok, message } = await postJson("/api/profile/password/code");
      if (!ok) {
        toast.error(message ?? "Nie udało się wysłać kodu");
        return;
      }
      toast.success(message ?? "Kod został wysłany");
      setStep("verify");
      setCooldown(PASSWORD_CODE_RESEND_SECONDS);
    } catch {
      toast.error("Nie udało się wysłać kodu");
    } finally {
      setSending(false);
    }
  };

  const savePassword = async () => {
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
      const { ok, message } = await postJson("/api/profile/password", {
        code,
        password,
      });
      if (!ok) {
        toast.error(message ?? "Nie udało się zmienić hasła");
        return;
      }
      toast.success(
        hasPassword ? "Hasło zostało zmienione 🔐" : "Hasło zostało ustawione 🔐",
      );
      setHasPassword(true);
      setChangedAt(new Date());
      close();
    } catch {
      toast.error("Nie udało się zmienić hasła");
    } finally {
      setSaving(false);
    }
  };

  // Enter у полях пароля не повинен відправляти форму профілю
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!saving) savePassword();
    }
  };

  const lengthOk = password.length >= PASSWORD_MIN_LENGTH;
  const matchOk = confirmPassword.length > 0 && password === confirmPassword;
  const justChanged = changedAt !== null && step === "idle";

  return (
    <div className="space-y-1">
      <label className="ml-1 text-xs font-bold uppercase text-gray-400">
        Hasło
      </label>

      {/* Рядок із маскою пароля */}
      <div
        className={cn(
          "flex h-11 items-center justify-between rounded-xl border px-3 transition-colors duration-500",
          justChanged
            ? "border-green-300 bg-green-50"
            : "border-gray-100 bg-gray-50",
        )}
      >
        <span
          className={cn(
            "text-sm",
            hasPassword
              ? "tracking-[0.2em] text-gray-500"
              : "italic text-gray-400",
          )}
          aria-label={hasPassword ? "Hasło ustawione" : "Hasło nieustawione"}
        >
          {hasPassword ? "••••••••" : "Nie ustawiono"}
        </span>

        {step === "idle" ? (
          <button
            type="button"
            onClick={() => setStep("request")}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-violet-600 transition-colors hover:bg-violet-50 hover:text-violet-700"
          >
            {hasPassword ? "Zmień" : "Ustaw"}
          </button>
        ) : (
          <button
            type="button"
            onClick={close}
            className="rounded-lg px-2 py-1 text-sm font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
          >
            Anuluj
          </button>
        )}
      </div>

      {/* Підтвердження після зміни */}
      {justChanged && (
        <p
          role="status"
          className="ml-1 flex items-center gap-1.5 pt-1 text-sm font-medium text-green-600"
        >
          <CheckCircle2 size={16} />
          Hasło zmienione dziś o {formatTime(changedAt)}
        </p>
      )}

      {!hasPassword && step === "idle" && !justChanged && (
        <p className="ml-1 pt-1 text-xs text-gray-400">
          Logujesz się przez Google. Możesz też ustawić hasło do logowania
          e-mailem.
        </p>
      )}

      {/* Крок 1: відправка коду */}
      {step === "request" && (
        <div className="mt-2 space-y-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-4">
          <p className="text-sm leading-relaxed text-gray-600">
            Dla bezpieczeństwa wyślemy 6-cyfrowy kod na{" "}
            <span className="font-semibold text-gray-800">{email}</span>.
          </p>
          <Button
            type="button"
            onClick={sendCode}
            loading={sending}
            className="h-11 w-full rounded-xl bg-violet-600 font-semibold text-white hover:bg-violet-700"
          >
            Wyślij kod na e-mail
          </Button>
        </div>
      )}

      {/* Крок 2: код + новий пароль */}
      {step === "verify" && (
        <div
          className="mt-2 space-y-4 rounded-2xl border border-violet-100 bg-violet-50/50 p-4"
          onKeyDown={onKeyDown}
        >
          <p className="flex items-start gap-2 text-sm leading-relaxed text-violet-800">
            <MailCheck size={18} className="mt-0.5 shrink-0" />
            <span>
              Kod wysłaliśmy na <b>{email}</b>. Jest ważny{" "}
              {PASSWORD_CODE_TTL_MINUTES} minut — sprawdź też folder spam.
            </span>
          </p>

          <div className="space-y-1">
            <label
              htmlFor="password-code"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Kod z e-maila
            </label>
            <Input
              id="password-code"
              ref={codeInputRef}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              className="h-11 rounded-xl border-gray-200 bg-white text-center font-mono text-lg tracking-[0.5em]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-password"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Nowe hasło
            </label>
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                maxLength={PASSWORD_MAX_LENGTH}
                className="h-11 rounded-xl border-gray-200 bg-white pr-11"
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
              htmlFor="confirm-password"
              className="ml-1 text-xs font-bold uppercase text-gray-400"
            >
              Powtórz hasło
            </label>
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              className="h-11 rounded-xl border-gray-200 bg-white"
            />
          </div>

          {/* Вимоги, які підсвічуються під час введення */}
          <ul className="space-y-1 text-xs">
            <Requirement ok={lengthOk}>
              Co najmniej {PASSWORD_MIN_LENGTH} znaków
            </Requirement>
            <Requirement ok={matchOk}>Hasła są takie same</Requirement>
          </ul>

          <Button
            type="button"
            onClick={savePassword}
            loading={saving}
            className="h-11 w-full rounded-xl bg-violet-600 font-semibold text-white hover:bg-violet-700"
          >
            {hasPassword ? "Zapisz nowe hasło" : "Ustaw hasło"}
          </Button>

          <button
            type="button"
            onClick={sendCode}
            disabled={cooldown > 0 || sending}
            className="w-full text-center text-sm font-medium text-violet-600 hover:text-violet-700 disabled:cursor-not-allowed disabled:text-gray-400"
          >
            {cooldown > 0
              ? `Nie dostałeś kodu? Wyślij ponownie za ${cooldown} s`
              : "Nie dostałeś kodu? Wyślij ponownie"}
          </button>
        </div>
      )}
    </div>
  );
};

export const Requirement: React.FC<React.PropsWithChildren<{ ok: boolean }>> = ({
  ok,
  children,
}) => (
  <li
    className={cn(
      "flex items-center gap-1.5 transition-colors",
      ok ? "text-green-600" : "text-gray-400",
    )}
  >
    <Check size={14} className={ok ? "opacity-100" : "opacity-40"} />
    {children}
  </li>
);
