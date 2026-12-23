import React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PASSWORD_MAX_LENGTH,
  validateNewPassword,
} from "@/lib/password-change";
import type { PendingVerification } from "./verify-email-form";

interface Props {
  /** Акаунт створено — лишилося підтвердити пошту кодом */
  onVerify: (pending: PendingVerification) => void;
}

export const RegisterForm: React.FC<Props> = ({ onVerify }) => {
  const form = useForm({
    mode: "onChange", // перевірка під час введення
    defaultValues: {
      email: "",
      fullName: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: any) => {
    try {
      if (data.password !== data.confirmPassword) {
        return toast.error("Hasła nie pasują do siebie");
      }

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        return toast.error(
          typeof body?.message === "string" && response.status === 400
            ? body.message
            : "Nie udało się zarejestrować. Spróbuj ponownie.",
        );
      }

      const { codeSent } = await response.json();
      onVerify({
        email: data.email.trim(),
        password: data.password,
        codeSent: Boolean(codeSent),
      });
    } catch (error) {
      toast.error("Nie udało się zarejestrować. Spróbuj ponownie.");
    }
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div className="flex items-center justify-between">
        <div className="mr-2">
          <h2 className="text-2xl font-bold">Rejestracja</h2>
          <p className="text-gray-400">
            Stwórz konto, aby zapisywać historię zakupów
          </p>
        </div>
      </div>

      <div>
        <Input
          {...form.register("email", {
            required: "Email jest wymagany", // Текст, якщо поле пусте
            pattern: {
              value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, // Формула правильного email
              message: "Wprowadź poprawny adres email", // Текст помилки, якщо email невірний
            },
          })}
          placeholder="Email"
          type="email"
          // Якщо є помилка, робимо рамку червоною
          className={
            form.formState.errors.email
              ? "border-red-500 focus-visible:ring-red-500"
              : ""
          }
        />
        {/* Показуємо сам текст помилки під інпутом */}
        {form.formState.errors.email && (
          <p className="mt-1 text-sm text-red-500">
            {form.formState.errors.email.message as string}
          </p>
        )}
      </div>

      <Input
        {...form.register("fullName", { required: true })}
        placeholder="Pełne imię"
      />
      <div>
        <Input
          {...form.register("password", {
            required: true,
            validate: (value) => validateNewPassword(value) ?? true,
          })}
          placeholder="Hasło"
          type="password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          aria-invalid={!!form.formState.errors.password}
          className={
            form.formState.errors.password
              ? "border-red-500 focus-visible:ring-red-500"
              : ""
          }
        />
        {form.formState.errors.password?.message && (
          <p className="mt-1 text-sm text-red-500">
            {form.formState.errors.password.message as string}
          </p>
        )}
      </div>
      <Input
        {...form.register("confirmPassword", { required: true })}
        placeholder="Potwierdź hasło"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_MAX_LENGTH}
      />

      <Button
        disabled={form.formState.isSubmitting}
        className="h-12 text-base font-bold"
        type="submit"
      >
        Zarejestruj się
      </Button>
    </form>
  );
};
