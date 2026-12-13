"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { Check, PackageCheck, RotateCcw, X } from "lucide-react";
import type { ReturnStatus } from "@prisma/client";
import {
  acceptReturn,
  markRefundedManually,
  receiveReturn,
  rejectReturn,
  retryRefund,
} from "@/app/actions/returns";
import { cn } from "@/lib/utils";

type Result = { success: boolean; message?: string };

const base =
  "inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60";
const primary = cn(base, "bg-violet-600 text-white hover:bg-violet-700");
const secondary = cn(
  base,
  "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
);
const danger = cn(
  base,
  "border border-red-200 bg-white text-red-600 hover:bg-red-50",
);

/** Кнопки наступного кроку повернення в адмінці. */
export const ReturnActions: React.FC<{
  id: number;
  status: ReturnStatus;
  amount: string;
  hasRefundError: boolean;
}> = ({ id, status, amount, hasRefundError }) => {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");

  const run = async (action: () => Promise<Result>, done: string) => {
    setBusy(true);
    const result = await action();
    setBusy(false);
    if (result.success) {
      toast.success(done);
      setRejecting(false);
    } else {
      toast.error(result.message ?? "Coś poszło nie tak");
    }
    router.refresh();
  };

  if (rejecting) {
    return (
      <form
        className="flex w-full flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => rejectReturn(id, note), "Zwrot odrzucony");
        }}
      >
        <input
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Powód odrzucenia (zobaczy go klient)"
          className="h-9 min-w-0 flex-1 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !note.trim()}
            className={danger}
          >
            Odrzuć
          </button>
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className={secondary}
          >
            Anuluj
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === "REQUESTED" && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(
              () => acceptReturn(id),
              "Zwrot przyjęty — klient dostanie instrukcję e-mailem",
            )
          }
          className={primary}
        >
          <Check size={16} /> Przyjmij
        </button>
      )}

      {status === "ACCEPTED" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              !window.confirm(
                `Meble dotarły? Wrócą na magazyn, a klient dostanie ${amount} na kartę.`,
              )
            ) {
              return;
            }
            run(() => receiveReturn(id), `Zwrócono ${amount}`);
          }}
          className={primary}
        >
          <PackageCheck size={16} /> Odebrano — zwróć {amount}
        </button>
      )}

      {(status === "REQUESTED" || status === "ACCEPTED") && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setRejecting(true)}
          className={danger}
        >
          <X size={16} /> Odrzuć
        </button>
      )}

      {status === "RECEIVED" && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => retryRefund(id), `Zwrócono ${amount}`)}
            className={primary}
          >
            <RotateCcw size={16} /> Ponów zwrot pieniędzy
          </button>
          {hasRefundError && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    `Oznaczyć jako zwrócone? Zrób to tylko, jeśli ${amount} oddano klientowi poza sklepem.`,
                  )
                ) {
                  run(
                    () => markRefundedManually(id),
                    "Oznaczono jako zwrócone",
                  );
                }
              }}
              className={secondary}
            >
              Zwrócono ręcznie
            </button>
          )}
        </>
      )}
    </div>
  );
};
