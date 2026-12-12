import React from "react";
import { UseFormReturn } from "react-hook-form";
import { Check, Package, Store, Truck, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPLN } from "@/lib/order-summary";
import {
  DELIVERY_METHOD_IDS,
  DELIVERY_OPTIONS,
  deliveryPrice,
  type DeliveryMethod,
} from "@/lib/delivery";
import { CheckoutFormValues } from "./checkout-form-schema";

const ICONS: Record<DeliveryMethod, LucideIcon> = {
  COURIER: Truck,
  CARRY_IN: Package,
  PICKUP: Store,
};

interface Props {
  form: UseFormReturn<CheckoutFormValues>;
  /** Вартість меблів у кошику — від неї залежить безкоштовна доставка */
  itemsTotal: number;
  className?: string;
}

export const CheckoutDeliveryMethod: React.FC<Props> = ({
  form,
  itemsTotal,
  className,
}) => {
  const selected = form.watch("deliveryMethod");

  return (
    <fieldset className={cn("grid gap-3 md:grid-cols-3", className)}>
      <legend className="sr-only">Sposób dostawy</legend>
      {DELIVERY_METHOD_IDS.map((method) => {
        const option = DELIVERY_OPTIONS[method];
        const price = deliveryPrice(method, itemsTotal);
        const Icon = ICONS[method];
        const checked = selected === method;
        const freeThanksToThreshold = price === 0 && option.price > 0;

        return (
          <label
            key={method}
            className={cn(
              "relative flex cursor-pointer flex-col gap-3 rounded-2xl border bg-white p-4 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-gray-900/10",
              checked
                ? "border-gray-900 shadow-sm"
                : "border-gray-200 hover:border-gray-400",
            )}
          >
            <input
              type="radio"
              value={method}
              {...form.register("deliveryMethod")}
              className="sr-only"
            />
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-xl",
                  checked
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600",
                )}
              >
                <Icon size={20} aria-hidden />
              </span>
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full border",
                  checked
                    ? "border-gray-900 bg-gray-900 text-white"
                    : "border-gray-300",
                )}
                aria-hidden
              >
                {checked && <Check size={12} strokeWidth={3} />}
              </span>
            </div>
            <div>
              <p className="font-bold text-gray-900">{option.label}</p>
              <p className="mt-0.5 text-sm text-gray-500">
                {option.description}
              </p>
            </div>
            <p className="mt-auto text-sm font-bold">
              {price === 0 ? (
                <span className="text-green-600">
                  Gratis
                  {freeThanksToThreshold && (
                    <span className="ml-1.5 font-normal text-gray-400 line-through">
                      {formatPLN(option.price)}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-gray-900">{formatPLN(price)}</span>
              )}
            </p>
          </label>
        );
      })}
    </fieldset>
  );
};
