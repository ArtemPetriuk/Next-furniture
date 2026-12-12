import { z } from "zod";
import { DELIVERY_METHOD_IDS, DELIVERY_OPTIONS } from "@/lib/delivery";

// Ця ж схема перевіряє дані й на сервері (POST /api/orders)
export const checkoutFormSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, { message: "Imię musi mieć co najmniej 2 znaki" }),
    lastName: z
      .string()
      .trim()
      .min(2, { message: "Nazwisko musi mieć co najmniej 2 znaki" }),
    email: z
      .string()
      .trim()
      .email({ message: "Wprowadź prawidłowy adres e-mail" }),
    phone: z
      .string()
      .trim()
      .min(9, { message: "Wprowadź poprawny numer telefonu" }),
    deliveryMethod: z.enum(DELIVERY_METHOD_IDS, {
      message: "Wybierz sposób dostawy",
    }),
    address: z.string().trim(),
    comment: z.string().optional(),
  })
  // Адреса потрібна, лише коли веземо до клієнта
  .superRefine((values, ctx) => {
    if (
      DELIVERY_OPTIONS[values.deliveryMethod].toCustomer &&
      values.address.length < 5
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "Wprowadź pełny adres dostawy",
      });
    }
  });

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;
