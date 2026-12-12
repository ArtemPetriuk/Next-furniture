"use client";

import React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { deleteReview } from "@/app/actions/delete-review";

export const DeleteReviewButton: React.FC<{ id: number; author: string }> = ({
  id,
  author,
}) => {
  const [isDeleting, setIsDeleting] = React.useState(false);

  const onClick = async () => {
    if (
      !confirm(
        `Usunąć opinię użytkownika ${author}? Tej operacji nie można cofnąć.`,
      )
    ) {
      return;
    }

    setIsDeleting(true);
    const result = await deleteReview(id);
    if (result.success) {
      toast.success("Opinia została usunięta");
    } else {
      toast.error(result.error || "Nie udało się usunąć opinii.");
      setIsDeleting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDeleting}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 disabled:opacity-50"
      title="Usuń opinię"
      aria-label={`Usuń opinię użytkownika ${author}`}
    >
      {isDeleting ? (
        <Loader2 size={16} className="animate-spin" aria-hidden />
      ) : (
        <Trash2 size={16} aria-hidden />
      )}
      <span className="hidden sm:inline">Usuń</span>
    </button>
  );
};
