import {
  furnitureTypeLabel,
  isFurnitureType,
  type FurnitureType,
  type Room,
  type SetChange,
} from "./furniture-types";
import { weightedRating } from "./top-rated";

/**
 * Комплект меблів під бюджет. Що саме потрібно (диван, столик, крісло…) і в
 * якому порядку важливості, вирішує AI-асистент. А цей код вибирає конкретні
 * товари й рахує суму: мовна модель у переборі комбінацій помиляється.
 */

export type Tone = "light" | "dark";

export type SetRequestItem = {
  type: FurnitureType;
  quantity: number;
  /** Варіант з попереднього комплекту: без change лишається саме він */
  currentVariantId?: number;
  /** Чим замінити поточний; якщо нічого не підійшло, він лишається */
  change?: SetChange;
};

export type SetRequest = {
  budget: number;
  /** Від найважливішого: якщо бюджету не вистачає, відпадають останні */
  items: SetRequestItem[];
  room?: Room;
  tone?: Tone;
  /** Клієнт просить якнайдешевше, а не найкраще в межах бюджету */
  cheapest?: boolean;
};

export type SetProduct = {
  id: number;
  name: string;
  categoryId: number;
  imageUrl: string;
  rooms: string[];
  rating: { average: number; count: number };
  items: { id: number; price: number; options: string | null; stock: number }[];
  colors: { id: number; name: string; hex: string }[];
  colorImages: { colorId: number; imageUrl: string }[];
};

export type SetColor = {
  colorId: number;
  name: string;
  hex: string;
  /** Фото в цьому кольорі; null — немає, показуємо основне */
  imageUrl: string | null;
};

export type SetLine = {
  type: FurnitureType;
  productId: number;
  name: string;
  imageUrl: string;
  variantId: number;
  variant: string;
  unitPrice: number;
  quantity: number;
  colorId: number | null;
  colors: SetColor[];
};

export type FurnitureSet = {
  lines: SetLine[];
  total: number;
  /** Що не вмістилося в бюджет або чого немає на складі */
  missing: { label: string; quantity: number; cheapest: number | null }[];
  /** Просили замінити, але кращої відповіді в каталозі чи бюджеті немає */
  unchanged: string[];
};

// ---------------------------------------------------------------- кольори

/** Світлість кольору за сприйняттям ока (L* з CIELAB), 0–100 */
export const lightness = (hex: string) => {
  const value = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [value >> 16, (value >> 8) & 255, value & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return y <= 0.008856 ? 903.3 * y : 116 * Math.cbrt(y) - 16;
};

/** 0 — колір не того тону, від 1 до 2 — того, і що він виразніший, то більше */
const toneMatch = (hex: string, tone: Tone) => {
  const l = lightness(hex);
  if (tone === "light") return l >= 65 ? 1 + (l - 65) / 35 : 0;
  return l <= 40 ? 1 + (40 - l) / 40 : 0;
};

/** Колір для комплекту: бажаний тон → колір основного фото → є своє фото */
export const pickColor = (product: SetProduct, tone?: Tone) => {
  const photoOf = (colorId: number) =>
    product.colorImages.find((image) => image.colorId === colorId)?.imageUrl;
  const score = (color: { id: number; hex: string }) =>
    (tone ? 4 * toneMatch(color.hex, tone) : 0) +
    (photoOf(color.id) === product.imageUrl ? 2 : 0) +
    (photoOf(color.id) ? 1 : 0);

  return product.colors.reduce<SetProduct["colors"][number] | null>(
    (best, color) => (!best || score(color) > score(best) ? color : best),
    null,
  );
};

// ---------------------------------------------------------------- підбір

type Candidate = {
  product: SetProduct;
  item: SetProduct["items"][number];
  cost: number;
  score: number;
};

/** Поточний товар замість заміни — лише коли нічого іншого не підійшло */
const FALLBACK_SCORE = -50;

/**
 * Задача про рюкзак із групами (multiple-choice knapsack): з кожної групи не
 * більше одного товару, сума в межах бюджету, загальна оцінка найбільша.
 * Динамічне програмування з кроком 1 zł дає точний оптимум.
 * Групи йдуть за важливістю: перша важить більше, ніж усі наступні разом.
 */
export function solveKnapsack<T extends { cost: number; score: number }>(
  groups: T[][],
  budget: number,
): (T | null)[] {
  const needed = groups.reduce(
    (sum, group) => sum + Math.max(0, ...group.map((c) => c.cost)),
    0,
  );
  const capacity = Math.floor(Math.min(budget, needed));

  let best = new Float64Array(capacity + 1);
  const choices = groups.map((group, index) => {
    // Більше за суму всіх можливих score, тож «взяти товар» завжди вигідніше
    const presence = 100 * 2 ** (groups.length - 1 - index);
    const next = best.slice();
    const choice = new Int16Array(capacity + 1).fill(-1);
    group.forEach((candidate, c) => {
      const value = presence + candidate.score;
      for (let sum = candidate.cost; sum <= capacity; sum++) {
        const total = best[sum - candidate.cost] + value;
        if (total > next[sum]) {
          next[sum] = total;
          choice[sum] = c;
        }
      }
    });
    best = next;
    return choice;
  });

  let left = capacity;
  const picked: (T | null)[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const candidate = groups[i][choices[i][left]] ?? null;
    picked.unshift(candidate);
    if (candidate) left -= candidate.cost;
  }
  return picked;
}

function candidatesFor(
  { type, quantity, currentVariantId, change }: SetRequestItem,
  importance: number,
  products: SetProduct[],
  request: SetRequest,
  storeAverage: number,
): Candidate[] {
  const { room, tone, cheapest } = request;

  const ofType = products.filter((p) => isFurnitureType(p, type));
  const inRoom = ofType.filter((p) => room && p.rooms.includes(room));

  const inStock = (pool: SetProduct[]) =>
    pool.flatMap((product) =>
      product.items
        .filter((item) => item.stock >= quantity)
        .map((item) => ({ product, item })),
    );
  const current = inStock(ofType).find((o) => o.item.id === currentVariantId);

  let offers = inStock(inRoom.length > 0 ? inRoom : ofType);
  if (current && !change) {
    offers = [current];
  } else if (current) {
    offers = offers.filter(({ product, item }) => {
      if (change === "cheaper") return item.price < current.item.price;
      if (change === "better") return item.price > current.item.price;
      return product.id !== current.product.id;
    });
  }
  const prices = offers.map(({ item }) => item.price);
  const low = Math.min(...prices);
  const range = Math.max(...prices) - low;

  const candidates = offers.map(({ product, item }) => {
    // 0 — найдешевший варіант цього типу, 1 — найдорожчий (більший, кращий)
    const pricePosition = range > 0 ? (item.price - low) / range : 0;
    const rating = weightedRating(product.rating, storeAverage) / 5;
    const inTone =
      tone && product.colors.some((color) => toneMatch(color.hex, tone) > 0);
    return {
      product,
      item,
      cost: item.price * quantity,
      score:
        rating +
        (cheapest ? -3 * pricePosition : pricePosition * importance) +
        (inTone ? 0.5 : 0),
    };
  });

  if (current && change) {
    const cost = current.item.price * quantity;
    candidates.push({ ...current, cost, score: FALLBACK_SCORE });
  }
  return candidates;
}

export function buildFurnitureSet(
  products: SetProduct[],
  request: SetRequest,
): FurnitureSet {
  const reviews = products.reduce((sum, p) => sum + p.rating.count, 0);
  const storeAverage =
    reviews > 0
      ? products.reduce((sum, p) => sum + p.rating.average * p.rating.count, 0) /
        reviews
      : 0;

  const groups = request.items.map((item, index) =>
    candidatesFor(
      item,
      // На головний предмет варто витратити більше, ніж на додатковий
      1 + (request.items.length - index) / request.items.length,
      products,
      request,
      storeAverage,
    ),
  );
  const picked = solveKnapsack(groups, request.budget);

  const lines: SetLine[] = [];
  const missing: FurnitureSet["missing"] = [];
  const unchanged: string[] = [];
  request.items.forEach((requested, index) => {
    const { type, quantity } = requested;
    const candidate = picked[index];
    if (!candidate) {
      const costs = groups[index].map((c) => c.cost);
      missing.push({
        label: furnitureTypeLabel(type),
        quantity,
        cheapest: costs.length > 0 ? Math.min(...costs) : null,
      });
      return;
    }
    const { product, item } = candidate;
    if (requested.change && item.id === requested.currentVariantId) {
      unchanged.push(furnitureTypeLabel(type));
    }
    lines.push({
      type,
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      variantId: item.id,
      variant: item.options?.trim() || "Standard",
      unitPrice: item.price,
      quantity,
      colorId: pickColor(product, request.tone)?.id ?? null,
      colors: product.colors.map((color) => ({
        colorId: color.id,
        name: color.name,
        hex: color.hex,
        imageUrl:
          product.colorImages.find((image) => image.colorId === color.id)
            ?.imageUrl ?? null,
      })),
    });
  });

  return {
    lines,
    total: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
    missing,
    unchanged,
  };
}
