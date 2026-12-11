"use client";

import React from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";

type SaveResult = { success: boolean; error?: string };

interface Props {
  initialValue: number;
  suffix: string;
  label: string;
  /** Повертає текст помилки, якщо значення не підходить. */
  validate: (value: number) => string | null;
  save: (value: number) => Promise<SaveResult>;
  successMessage: string;
  /** Додаткові класи поля залежно від поточного значення (напр. колір залишку). */
  toneClassName?: (value: number) => string;
}

/**
 * Числове поле, яке зберігається само: на blur або Enter, Esc — скасувати.
 * Поруч показує, що триває збереження або що воно вдалося.
 */
export const InlineNumberField: React.FC<Props> = ({
  initialValue,
  suffix,
  label,
  validate,
  save,
  successMessage,
  toneClassName,
}) => {
  const [saved, setSaved] = React.useState(initialValue);
  const [draft, setDraft] = React.useState(String(initialValue));
  const [state, setState] = React.useState<"idle" | "saving" | "saved">("idle");
  const skipBlur = React.useRef(false);

  React.useEffect(() => {
    if (state !== "saved") return;
    const t = setTimeout(() => setState("idle"), 1500);
    return () => clearTimeout(t);
  }, [state]);

  const commit = async () => {
    const value = Number(draft);
    if (draft.trim() === "" || value === saved) {
      setDraft(String(saved));
      return;
    }

    const error = validate(value);
    if (error) {
      toast.error(error);
      setDraft(String(saved));
      return;
    }

    setState("saving");
    const result = await save(value);

    if (result.success) {
      setSaved(value);
      setState("saved");
      toast.success(successMessage);
    } else {
      setState("idle");
      setDraft(String(saved));
      toast.error(result.error || "Nie udało się zapisać");
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      skipBlur.current = true;
      setDraft(String(saved));
      e.currentTarget.blur();
    }
  };

  const onBlur = () => {
    if (skipBlur.current) {
      skipBlur.current = false;
      return;
    }
    commit();
  };

  const current = Number(draft);

  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          "flex h-9 w-28 items-center rounded-xl border bg-white transition-colors focus-within:ring-4",
          toneClassName?.(current) ??
            "border-gray-200 focus-within:border-violet-500 focus-within:ring-violet-500/10",
          state === "saving" && "opacity-60",
        )}
      >
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          value={draft}
          disabled={state === "saving"}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          className="h-full w-full min-w-0 bg-transparent pl-3 text-right text-sm font-semibold tabular-nums text-gray-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="shrink-0 pl-1 pr-3 text-xs text-gray-400">
          {suffix}
        </span>
      </div>
      <span className="w-4 shrink-0" aria-live="polite">
        {state === "saving" && (
          <Loader2 size={16} className="animate-spin text-gray-400" />
        )}
        {state === "saved" && (
          <Check size={16} className="text-green-600" aria-label="Zapisano" />
        )}
      </span>
    </div>
  );
};
