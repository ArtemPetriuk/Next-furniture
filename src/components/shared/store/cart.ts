import { create } from "zustand";
import { isAxiosError } from "axios";
import { Api } from "../services/api-client";
import { CartStateItem } from "@/lib/get-cart-details";
import { CreateCartItemValues } from "../services/dto/cart.dto";
import { getCartDetails } from "@/lib/get-cart-details";

export interface CartState {
  loading: boolean;
  error: boolean;
  /* Повідомлення від сервера для клієнта (наприклад, про залишок на складі) */
  errorMessage: string | null;
  totalAmount: number;
  items: CartStateItem[];

  /* Получение товаров из корзины */
  fetchCartItems: () => Promise<void>;

  /* Запрос на обновление количества товара */
  updateItemQuantity: (id: number, quantity: number) => Promise<void>;

  /* Запрос на добавление товара в корзину */
  addCartItem: (values: any) => Promise<void>;

  /* Запрос на удаление товара из корзины */
  removeCartItem: (id: number) => Promise<void>;
}

// Показуємо клієнту лише зрозумілі повідомлення (4xx), а не технічні помилки сервера
const getClientErrorMessage = (error: unknown): string | null => {
  if (!isAxiosError(error)) return null;
  const status = error.response?.status ?? 0;
  const message = error.response?.data?.message;
  return status >= 400 && status < 500 && typeof message === "string"
    ? message
    : null;
};

// Кошик читають кілька компонентів одразу (кнопки кошика, шухляда, чат), і кожен
// просить його при монтуванні. Поки один запит у дорозі, інші чекають на нього.
let cartRequest: Promise<void> | null = null;

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  error: false,
  errorMessage: null,
  loading: true,
  totalAmount: 0,

  fetchCartItems: () => {
    if (cartRequest) return cartRequest;

    cartRequest = (async () => {
      try {
        set({ loading: true, error: false, errorMessage: null });
        const data = await Api.cart.getCart();
        set(getCartDetails(data));
      } catch (error) {
        console.error(error);
        set({ error: true, errorMessage: getClientErrorMessage(error) });
      } finally {
        set({ loading: false });
        cartRequest = null;
      }
    })();

    return cartRequest;
  },

  removeCartItem: async (id: number) => {
    try {
      set((state) => ({
        loading: true,
        error: false,
        errorMessage: null,
        items: state.items.map((item) =>
          item.id === id ? { ...item, disabled: true } : item,
        ),
      }));
      const data = await Api.cart.removeCartItem(id);
      set(getCartDetails(data));
    } catch (error) {
      console.error(error);
      set({ error: true, errorMessage: getClientErrorMessage(error) });
    } finally {
      set((state) => ({
        loading: false,
        items: state.items.map((item) => ({ ...item, disabled: false })),
      }));
    }
  },
  updateItemQuantity: async (id: number, quantity: number) => {
    try {
      set({ loading: true, error: false, errorMessage: null });
      const data = await Api.cart.updateItemQuantity(id, quantity);
      set(getCartDetails(data));
    } catch (error) {
      console.error(error);
      set({ error: true, errorMessage: getClientErrorMessage(error) });
    } finally {
      set({ loading: false });
    }
  },
  addCartItem: async (values: CreateCartItemValues) => {
    try {
      set({ loading: true, error: false, errorMessage: null });
      const data = await Api.cart.addCartItem(values); // робимо POST на API
      set(getCartDetails(data)); // оновлюємо стан
    } catch (error) {
      console.error(error);
      set({ error: true, errorMessage: getClientErrorMessage(error) });
    } finally {
      set({ loading: false }); // знімаємо loading
    }
  },
}));
