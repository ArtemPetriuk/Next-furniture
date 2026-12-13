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

type DeliveryFollowUp = {
  /** Крок у прогресі на сторінці успіху */
  stepLabel: string;
  /** Заголовок блоку з адресою */
  addressTitle: string;
  /** Примітка під адресою на сторінці успіху */
  contactNote: string;
  /** «Co dalej?» у листі після оплати: [заголовок, текст] */
  nextSteps: readonly (readonly [string, string])[];
};

const PACKING_STEP = [
  "Kompletujemy zamówienie",
  "Sprawdzamy i starannie pakujemy każdy mebel.",
] as const;
const SCHEDULE_STEP = [
  "Ustalamy termin dostawy",
  "Zadzwonimy, aby wybrać dogodny dla Ciebie dzień.",
] as const;

const toCustomerFollowUp = (
  title: string,
  text: string,
  montage: boolean,
): DeliveryFollowUp => ({
  stepLabel: "Dostawa",
  addressTitle: "Adres dostawy",
  contactNote:
    "Skontaktujemy się z Tobą telefonicznie, aby ustalić dogodny termin dostawy.",
  nextSteps: [
    PACKING_STEP,
    SCHEDULE_STEP,
    [title, montage ? `${text}, a monter skręci je na miejscu.` : `${text}.`],
  ],
});

const PICKUP_FOLLOW_UP: DeliveryFollowUp = {
  stepLabel: "Odbiór",
  addressTitle: "Miejsce odbioru",
  contactNote:
    "Zadzwonimy, gdy meble będą gotowe do odbioru. Weź ze sobą numer zamówienia.",
  nextSteps: [
    PACKING_STEP,
    [
      "Dajemy znać, że meble czekają",
      "Zadzwonimy, gdy zamówienie będzie gotowe do odbioru.",
    ],
    ["Odbiór w salonie", `Zapraszamy: ${STORE.address}.`],
  ],
};

/**
 * Тексти «що далі» для листа й сторінки успіху залежно від способу доставки.
 * Старі замовлення (method = null) мали доставку до дому.
 */
export const deliveryFollowUp = (
  method: DeliveryMethod | null | undefined,
  montage: boolean,
): DeliveryFollowUp => {
  switch (method) {
    case "PICKUP":
      return PICKUP_FOLLOW_UP;
    case "COURIER":
      return toCustomerFollowUp(
        "Dostawa kurierem",
        "Kurier dowiezie meble pod drzwi budynku",
        montage,
      );
    case "CARRY_IN":
      return toCustomerFollowUp(
        "Dostawa z wniesieniem",
        "Wnosimy meble do wskazanego pomieszczenia",
        montage,
      );
    default:
      return toCustomerFollowUp(
        "Dostawa do domu",
        "Przywieziemy meble",
        montage,
      );
  }
};
