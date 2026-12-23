import React from "react";
import { useForm } from "react-hook-form";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EMAIL_NOT_VERIFIED } from "@/lib/password-change";
import {
  requestVerificationCode,
  type PendingVerification,
} from "./verify-email-form";

interface Props {
  onClose?: () => void;
  defaultEmail?: string;
  /** Перехід до «Nie pamiętasz hasła?» з уже введеним e-mail */
  onForgotPassword?: (email: string) => void;
  /** Пароль правильний, але пошту ще треба підтвердити кодом */
  onVerify: (pending: PendingVerification) => void;
}

export const LoginForm: React.FC<Props> = ({
  onClose,
  defaultEmail = "",
  onForgotPassword,
  onVerify,
}) => {
  const form = useForm({
    defaultValues: {
      email: defaultEmail,
      password: "",
    },
  });

  const onSubmit = async (data: any) => {
    try {
      // Викликаємо NextAuth для входу
      const resp = await signIn("credentials", {
        ...data,
        redirect: false, // Не перезавантажувати сторінку
      });

      if (resp?.error === EMAIL_NOT_VERIFIED) {
        const sent = await requestVerificationCode(data.email, data.password);
        // 429 — попередній код надіслано щойно, він ще діє
        onVerify({
          email: data.email,
          password: data.password,
          codeSent: sent.ok || sent.status === 429,
        });
        return;
      }

      if (!resp?.ok) {
        throw Error();
      }

      toast.success("wypelniono pomyślnie!"); // Успішний вхід
      onClose?.();
      window.location.reload();
      // Закриваємо модалку
    } catch (error) {
      console.error("Error [LOGIN]", error);
      toast.error("nie udało się zalogować!"); // Помилка входу
    }
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div className="flex items-center justify-between">
        <div className="mr-2">
          <h2 className="text-2xl font-bold">Logowanie do konta</h2>
          <p className="text-gray-400">
            Wprowadź swoje dane, aby się zalogować
          </p>
        </div>
      </div>

      <Input
        {...form.register("email", { required: true })}
        placeholder="Email"
        type="email"
      />

      <div className="flex flex-col gap-2">
        <Input
          {...form.register("password", { required: true })}
          placeholder="Hasło"
          type="password"
          autoComplete="current-password"
        />
        {onForgotPassword && (
          <button
            type="button"
            onClick={() => onForgotPassword(form.getValues("email").trim())}
            className="ml-auto text-sm font-medium text-violet-600 transition-colors hover:text-violet-700"
          >
            Nie pamiętasz hasła?
          </button>
        )}
      </div>

      <Button
        disabled={form.formState.isSubmitting}
        className="h-12 text-base font-bold"
        type="submit"
      >
        {form.formState.isSubmitting ? "Logowanie..." : "Zaloguj się"}
      </Button>
    </form>
  );
};
