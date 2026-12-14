import { create } from "zustand";
import type { FurnitureSet, SetLine } from "@/lib/furniture-set";
import type { Room } from "@/lib/furniture-types";
import { useCartStore } from "../store/cart";

export type ChatSetLine = SetLine & {
  /** Клієнт прибрав позицію з комплекту */
  removed: boolean;
  /** Скільки штук уже в кошику: після збою повтор додасть лише решту */
  addedQuantity: number;
};

export type ChatSet = {
  id: string;
  room?: Room;
  budget: number;
  lines: ChatSetLine[];
  missing: FurnitureSet["missing"];
  status: "idle" | "adding" | "added";
  error: string | null;
};

export const activeLines = (set: ChatSet) =>
  set.lines.filter((line) => !line.removed);

export const setTotal = (set: ChatSet) =>
  activeLines(set).reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

type AddResult = { ok: true } | { ok: false; error: string };

interface FurnitureSetState {
  sets: Record<string, ChatSet>;
  create: (
    set: Pick<ChatSet, "room" | "budget" | "lines" | "missing">,
  ) => ChatSet;
  selectColor: (setId: string, productId: number, colorId: number) => void;
  toggleLine: (setId: string, productId: number) => void;
  addToCart: (setId: string) => Promise<AddResult>;
}

/**
 * Комплекти, які показав AI-асистент. Стан спільний для картки й бота: якщо
 * клієнт змінив колір у картці, а потім написав «додай усе», у кошик піде
 * саме те, що він бачить.
 */
export const useFurnitureSetStore = create<FurnitureSetState>((set, get) => {
  const update = (id: string, change: (current: ChatSet) => ChatSet) =>
    set((state) =>
      state.sets[id]
        ? { sets: { ...state.sets, [id]: change(state.sets[id]) } }
        : state,
    );

  const updateLine = (
    id: string,
    productId: number,
    change: (line: ChatSetLine) => ChatSetLine,
  ) =>
    update(id, (current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.productId === productId ? change(line) : line,
      ),
    }));

  const isEditable = (id: string) => get().sets[id]?.status === "idle";

  return {
    sets: {},

    create: (values) => {
      const created: ChatSet = {
        ...values,
        id: `set-${Object.keys(get().sets).length + 1}`,
        status: "idle",
        error: null,
      };
      set((state) => ({ sets: { ...state.sets, [created.id]: created } }));
      return created;
    },

    selectColor: (setId, productId, colorId) => {
      if (!isEditable(setId)) return;
      updateLine(setId, productId, (line) => ({ ...line, colorId }));
    },

    toggleLine: (setId, productId) => {
      if (!isEditable(setId)) return;
      updateLine(setId, productId, (line) => ({
        ...line,
        removed: !line.removed,
      }));
    },

    addToCart: async (setId) => {
      const current = get().sets[setId];
      if (!current) return { ok: false, error: "Nie znaleziono zestawu" };
      if (current.status !== "idle") {
        return { ok: false, error: "Ten zestaw jest już w koszyku" };
      }
      update(setId, (s) => ({ ...s, status: "adding", error: null }));

      for (const line of activeLines(current)) {
        // API кошика додає по одній штуці за запит
        for (let i = line.addedQuantity; i < line.quantity; i++) {
          await useCartStore.getState().addCartItem({
            productItemId: line.variantId,
            additionally: [],
            colorId: line.colorId ?? undefined,
          });
          const { error, errorMessage } = useCartStore.getState();
          if (error) {
            const message =
              errorMessage ?? `Nie udało się dodać: ${line.name}`;
            update(setId, (s) => ({ ...s, status: "idle", error: message }));
            return { ok: false, error: message };
          }
          updateLine(setId, line.productId, (l) => ({
            ...l,
            addedQuantity: i + 1,
          }));
        }
      }

      update(setId, (s) => ({ ...s, status: "added" }));
      return { ok: true };
    },
  };
});
