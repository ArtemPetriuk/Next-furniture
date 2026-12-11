"use client";

import React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deleteVariant } from "@/app/actions/delete-variant";
import { toast } from "react-hot-toast";

interface Props {
  id: number; // ID конкретного ProductItem
}

export const DeleteVariantButton: React.FC<Props> = ({ id }) => {
  const [isDeleting, setIsDeleting] = React.useState(false);

  const onClickDelete = async () => {
    if (!confirm("Czy na pewno chcesz usunąć ten konkretny wariant?")) return;

    setIsDeleting(true);
    const result = await deleteVariant(id);

    if (result.success) {
      toast.success("Wariant został usunięty");
    } else {
      toast.error(
        result.error ||
          "Błąd: nie można usunąć wariantu (może jest w czyimś koszyku)",
      );
      setIsDeleting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClickDelete}
      disabled={isDeleting}
      className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200 disabled:opacity-50"
      title="Usuń ten wariant"
      aria-label="Usuń ten wariant"
    >
      {isDeleting ? (
        <Loader2 size={18} className="animate-spin" />
      ) : (
        <Trash2 size={18} />
      )}
    </button>
  );
};
