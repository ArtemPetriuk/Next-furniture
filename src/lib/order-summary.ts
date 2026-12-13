/**
 * Знімок замовлення (те, що лежить в `Order.items`) і його розбір для UI.
 *
 * Новий формат (v2): масив рядків двох видів —
 *   { kind: "product", basePrice, unitPrice, lineTotal, quantity, productItem, additionally, colors, ... }
 *   { kind: "service", code: "MONTAGE", name, price, quantity, lineTotal }
 *   { kind: "service", code: "DELIVERY", method, name, price, quantity, lineTotal }
 * Сума всіх `lineTotal` дорівнює `Order.totalAmount`. Рядок доставки
 * пишеться й тоді, коли вона безкоштовна, щоб було видно обраний спосіб.
 * Замовлення до появи способів доставки його не мають (доставка була безкоштовна).
 *
 * Старі замовлення (до v2) зберігали лише позиції кошика, де `price` —
 * ціна за 1 шт. разом із додатками, а монтаж ніде не записувався. Для них
 * `parseOrderSummary` відновлює базову ціну, а різницю з `totalAmount`
 * показує як монтаж (якщо вона рівно MONTAGE_PRICE) або як коректу,
 * щоб список позицій завжди сходився з підсумком.
 */

import {
  DELIVERY_OPTIONS,
  deliveryPrice,
  isDeliveryMethod,
  type DeliveryMethod,
} from "./delivery";

export const MONTAGE_PRICE = 499;
export const MONTAGE_LABEL = "Montaż mebli";

/* ------------------------------------------------------------------ */
/* Типи для UI                                                          */
/* ------------------------------------------------------------------ */

export type OrderLineAddition = { name: string; price: number };

export type OrderLine = {
  key: string;
  /** Індекс рядка в `Order.items` — за ним повернення посилається на позицію */
  lineIndex: number;
  /** Варіант товару (для повернення на склад) */
  productItemId: number | null;
  productId: number | null;
  name: string;
  imageUrl: string | null;
  variant: string | null;
  color: { name: string; hex: string } | null;
  additions: OrderLineAddition[];
  /** Ціна самого варіанту за 1 шт. */
  basePrice: number;
  /** Ціна за 1 шт. разом із додатками. */
  unitPrice: number;
  quantity: number;
  /** unitPrice × quantity */
  lineTotal: number;
};

export type OrderCharge = {
  code: "MONTAGE" | "ADJUSTMENT";
  name: string;
  amount: number;
  /** true — відновлено зі старого замовлення за різницею сум. */
  inferred: boolean;
};

export type OrderDelivery = {
  method: DeliveryMethod | null;
  name: string;
  amount: number;
};

export type OrderSummary = {
  lines: OrderLine[];
  charges: OrderCharge[];
  /** null — старе замовлення без вибору доставки (вона була безкоштовна) */
  delivery: OrderDelivery | null;
  /** Кількість одиниць товару (з урахуванням quantity). */
  unitsCount: number;
  itemsSubtotal: number;
  total: number;
  hasMontage: boolean;
  isLegacy: boolean;
};

/* ------------------------------------------------------------------ */
/* Створення знімка (сервер, POST /api/orders)                          */
/* ------------------------------------------------------------------ */

type SnapshotCartItem = {
  quantity: number;
  productItem: {
    id: number;
    productId: number;
    price: number;
    options: string | null;
    product: {
      id: number;
      name: string;
      imageUrl: string;
      slug?: string | null;
      colorImages?: { colorId: number; imageUrl: string }[];
    };
  };
  additionally: { id: number; name: string; price: number }[];
  colors: { id: number; name: string; hex: string }[];
};

export type StoredProductLine = {
  kind: "product";
  quantity: number;
  basePrice: number;
  unitPrice: number;
  lineTotal: number;
  /** Дублює unitPrice — для сумісності зі старими читачами. */
  price: number;
  imageUrl: string;
  productItem: {
    id: number;
    productId: number;
    options: string | null;
    price: number;
    product: { id: number; name: string; imageUrl: string; slug: string | null };
  };
  additionally: { id: number; name: string; price: number }[];
  colors: { id: number; name: string; hex: string }[];
};

export type StoredServiceLine = {
  kind: "service";
  code: "MONTAGE" | "DELIVERY";
  method?: DeliveryMethod;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
};

export type StoredOrderLine = StoredProductLine | StoredServiceLine;

export const buildOrderSnapshot = (
  cartItems: SnapshotCartItem[],
  options: { montage: boolean; delivery: DeliveryMethod },
): { items: StoredOrderLine[]; totalAmount: number } => {
  const productLines: StoredProductLine[] = cartItems.map((item) => {
    const { productItem } = item;
    const color = item.colors[0] ?? null;
    const additionsPrice = sumBy(item.additionally, (a) => a.price);
    const unitPrice = productItem.price + additionsPrice;

    // Фото саме того кольору, який купили (якщо є)
    const colorImage = color
      ? productItem.product.colorImages?.find((ci) => ci.colorId === color.id)
          ?.imageUrl
      : undefined;

    return {
      kind: "product",
      quantity: item.quantity,
      basePrice: productItem.price,
      unitPrice,
      lineTotal: unitPrice * item.quantity,
      price: unitPrice,
      imageUrl: colorImage || productItem.product.imageUrl,
      productItem: {
        id: productItem.id,
        productId: productItem.productId,
        options: productItem.options,
        price: productItem.price,
        product: {
          id: productItem.product.id,
          name: productItem.product.name,
          imageUrl: productItem.product.imageUrl,
          slug: productItem.product.slug ?? null,
        },
      },
      additionally: item.additionally.map(({ id, name, price }) => ({
        id,
        name,
        price,
      })),
      colors: item.colors.map(({ id, name, hex }) => ({ id, name, hex })),
    };
  });

  const serviceLines: StoredServiceLine[] = [];
  if (options.montage) {
    serviceLines.push({
      kind: "service",
      code: "MONTAGE",
      name: MONTAGE_LABEL,
      price: MONTAGE_PRICE,
      quantity: 1,
      lineTotal: MONTAGE_PRICE,
    });
  }

  const shipping = deliveryPrice(
    options.delivery,
    sumBy(productLines, (l) => l.lineTotal),
  );
  serviceLines.push({
    kind: "service",
    code: "DELIVERY",
    method: options.delivery,
    name: DELIVERY_OPTIONS[options.delivery].label,
    price: shipping,
    quantity: 1,
    lineTotal: shipping,
  });

  const items: StoredOrderLine[] = [...productLines, ...serviceLines];

  return { items, totalAmount: sumBy(items, (l) => l.lineTotal) };
};

/* ------------------------------------------------------------------ */
/* Розбір знімка для відображення (клієнт і сервер)                     */
/* ------------------------------------------------------------------ */

export const parseOrderItems = (raw: unknown): any[] => {
  let value = raw;
  // Старі замовлення зберігались як JSON-рядок усередині Json-поля
  for (let i = 0; i < 3 && typeof value === "string"; i++) {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? value : [];
};

export const parseOrderSummary = (order: {
  items: unknown;
  totalAmount: number;
}): OrderSummary => {
  const raw = parseOrderItems(order.items);
  const isLegacy = !raw.some((r) => r && typeof r.kind === "string");

  const lines: OrderLine[] = [];
  const charges: OrderCharge[] = [];
  let delivery: OrderDelivery | null = null;

  raw.forEach((item, index) => {
    if (!item || typeof item !== "object") return;

    if (item.kind === "service" && item.code === "DELIVERY") {
      delivery = {
        method: isDeliveryMethod(item.method) ? item.method : null,
        name: item.name || "Dostawa",
        amount: toNumber(item.lineTotal ?? item.price),
      };
      return;
    }

    if (item.kind === "service") {
      charges.push({
        code: "MONTAGE",
        name: item.name || MONTAGE_LABEL,
        amount: toNumber(item.lineTotal ?? item.price),
        inferred: false,
      });
      return;
    }

    const additions: OrderLineAddition[] = Array.isArray(item.additionally)
      ? item.additionally.map((a: any) => ({
          name: String(a?.name ?? "Dodatek"),
          price: toNumber(a?.price),
        }))
      : [];
    const additionsPrice = sumBy(additions, (a) => a.price);
    const quantity = Math.max(1, toNumber(item.quantity) || 1);

    // v2 має явні ціни; у старих `price` — це вже ціна з додатками
    const unitPrice = toNumber(
      item.unitPrice ?? item.price ?? item.productItem?.price,
    );
    const basePrice =
      item.basePrice != null
        ? toNumber(item.basePrice)
        : Math.max(0, unitPrice - additionsPrice);
    const lineTotal =
      item.lineTotal != null ? toNumber(item.lineTotal) : unitPrice * quantity;

    const product = item.productItem?.product;
    const color = Array.isArray(item.colors) ? item.colors[0] : null;
    const variant =
      typeof item.productItem?.options === "string"
        ? item.productItem.options.trim() || null
        : null;

    lines.push({
      key: `${item.productItem?.id ?? "p"}-${index}`,
      lineIndex: index,
      productItemId: toNumberOrNull(item.productItem?.id),
      productId: toNumberOrNull(product?.id ?? item.productItem?.productId),
      name: product?.name || "Nieznany produkt",
      imageUrl: item.imageUrl || product?.imageUrl || null,
      variant,
      color: color?.name ? { name: color.name, hex: color.hex } : null,
      additions,
      basePrice,
      unitPrice,
      quantity,
      lineTotal,
    });
  });

  const itemsSubtotal = sumBy(lines, (l) => l.lineTotal);
  const total = toNumber(order.totalAmount);

  // Різниця між підсумком і позиціями (старі замовлення без запису монтажу)
  const deliveryAmount = (delivery as OrderDelivery | null)?.amount ?? 0;
  const diff =
    total - itemsSubtotal - sumBy(charges, (c) => c.amount) - deliveryAmount;
  if (diff !== 0) {
    const isMontage =
      isLegacy && diff === MONTAGE_PRICE && !charges.some((c) => c.code === "MONTAGE");
    charges.push(
      isMontage
        ? { code: "MONTAGE", name: MONTAGE_LABEL, amount: diff, inferred: true }
        : {
            code: "ADJUSTMENT",
            name: diff > 0 ? "Inne opłaty" : "Korekta ceny",
            amount: diff,
            inferred: true,
          },
    );
  }

  return {
    lines,
    charges,
    delivery,
    unitsCount: sumBy(lines, (l) => l.quantity),
    itemsSubtotal,
    total,
    hasMontage: charges.some((c) => c.code === "MONTAGE"),
    isLegacy,
  };
};

/* ------------------------------------------------------------------ */
/* Форматування                                                         */
/* ------------------------------------------------------------------ */

const plnFormatter = new Intl.NumberFormat("pl-PL", {
  maximumFractionDigits: 2,
});

export const formatPLN = (value: number) => `${plnFormatter.format(value)} zł`;

/** Рядок «доставка» в підсумку; старі замовлення мали безкоштовну доставку. */
export const deliveryRow = (summary: OrderSummary) => ({
  label: summary.delivery?.name ?? "Dostawa",
  value:
    summary.delivery && summary.delivery.amount > 0
      ? formatPLN(summary.delivery.amount)
      : "Gratis",
  free: !summary.delivery || summary.delivery.amount === 0,
});

export const formatSignedPLN = (value: number) =>
  `${value < 0 ? "−" : "+"}${formatPLN(Math.abs(value))}`;

/** Польська множина: 1 produkt, 2–4 produkty, 5+ produktów (але 12–14 produktów). */
const pluralizePl = (n: number, one: string, few: string, many: string) => {
  if (n === 1) return `1 ${one}`;
  const lastTwo = n % 100;
  const last = n % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
    return `${n} ${few}`;
  }
  return `${n} ${many}`;
};

export const pluralizeProducts = (n: number) =>
  pluralizePl(n, "produkt", "produkty", "produktów");

export const pluralizeOrders = (n: number) =>
  pluralizePl(n, "zamówienie", "zamówienia", "zamówień");

export const pluralizeVariants = (n: number) =>
  pluralizePl(n, "wariant", "warianty", "wariantów");

// Знахідний відмінок, для «Znaleziono 1 opinię»
export const pluralizeReviews = (n: number) =>
  pluralizePl(n, "opinię", "opinie", "opinii");

/* ------------------------------------------------------------------ */

function sumBy<T>(list: T[], pick: (item: T) => number) {
  return list.reduce((acc, item) => acc + pick(item), 0);
}

function toNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toNumberOrNull(value: unknown) {
  const n = Number(value);
  return value != null && Number.isFinite(n) ? n : null;
}
