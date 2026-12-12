import { STORE } from "./store-info";

/**
 * Способи доставки в одному місці: checkout, сервер замовлення, регламент.
 * Ціну завжди рахує сервер за цими ж правилами, клієнт лише показує її.
 */

export const DELIVERY_METHOD_IDS = ["COURIER", "CARRY_IN", "PICKUP"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHOD_IDS)[number];

type DeliveryOption = {
  label: string;
  description: string;
  price: number;
  /** Від якої вартості меблів доставка безкоштовна */
  freeFrom?: number;
  /** Чи потрібна адреса клієнта (і чи можливий монтаж у нього вдома) */
  toCustomer: boolean;
};

export const DELIVERY_OPTIONS: Record<DeliveryMethod, DeliveryOption> = {
  COURIER: {
    label: "Dostawa kurierem",
    description: "Pod drzwi budynku, 2–4 dni robocze",
    price: 99,
    freeFrom: 2000,
    toCustomer: true,
  },
  CARRY_IN: {
    label: "Dostawa z wniesieniem",
    description: "Wnosimy meble do wskazanego pomieszczenia, 3–5 dni roboczych",
    price: 199,
    toCustomer: true,
  },
  PICKUP: {
    label: "Odbiór osobisty",
    description: `Salon: ${STORE.address}`,
    price: 0,
    toCustomer: false,
  },
};

export const DEFAULT_DELIVERY_METHOD: DeliveryMethod = "COURIER";

export const isDeliveryMethod = (value: unknown): value is DeliveryMethod =>
  DELIVERY_METHOD_IDS.includes(value as DeliveryMethod);

/** Вартість доставки для суми меблів (без монтажу). */
export const deliveryPrice = (method: DeliveryMethod, itemsTotal: number) => {
  const option = DELIVERY_OPTIONS[method];
  return option.freeFrom !== undefined && itemsTotal >= option.freeFrom
    ? 0
    : option.price;
};

export const PICKUP_ADDRESS = `Odbiór osobisty: ${STORE.address}`;
