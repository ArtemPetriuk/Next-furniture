import { create } from "zustand";

/* Кошик, який відкривається з коду (після «Dodaj do koszyka» на сторінці товару) */
interface CartDrawerState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useCartDrawerStore = create<CartDrawerState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
