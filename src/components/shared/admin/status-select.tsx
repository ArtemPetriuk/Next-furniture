"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "react-hot-toast";
import { OrderStatus } from "@prisma/client";
import { updateOrderStatus } from "@/app/actions/update-order-status";
import { ORDER_STATUS, ORDER_STATUSES } from "@/lib/order-status-ui";
import { cn } from "@/lib/utils";

interface Props {
  id: number;
  currentStatus: OrderStatus;
}

export const StatusSelect: React.FC<Props> = ({ id, currentStatus }) => {
  const [isLoading, setIsLoading] = useState(false);
  // Оптимістичний стан: колір міняється одразу, до відповіді сервера
  const [optimisticStatus, setOptimisticStatus] =
    useState<OrderStatus>(currentStatus);

  const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as OrderStatus;

    setIsLoading(true);
    setOptimisticStatus(newStatus);

    const result = await updateOrderStatus(id, newStatus);

    if (result.success) {
      toast.success("Status został zaktualizowany!");
    } else {
      toast.error(result.message ?? "Błąd podczas aktualizacji statusu");
      setOptimisticStatus(currentStatus);
    }

    setIsLoading(false);
  };

  const meta = ORDER_STATUS[optimisticStatus];

  return (
    <div className={cn("relative", isLoading && "cursor-wait opacity-60")}>
      <span
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full",
          meta.dot,
        )}
        aria-hidden
      />
      <select
        value={optimisticStatus}
        onChange={handleChange}
        disabled={isLoading}
        aria-label={`Status zamówienia #${id}`}
        className={cn(
          "h-9 cursor-pointer appearance-none rounded-full border pl-7 pr-8 text-sm font-semibold outline-none transition-colors focus-visible:ring-4 disabled:cursor-wait",
          meta.select,
        )}
      >
        {ORDER_STATUSES.map((status) => (
          <option
            key={status}
            value={status}
            className="bg-white font-medium text-gray-900"
          >
            {ORDER_STATUS[status].label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-70"
        aria-hidden
      />
    </div>
  );
};
