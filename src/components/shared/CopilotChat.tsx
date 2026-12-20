"use client";

import React from "react";
import {
  CopilotKit,
  useCopilotAction,
  useCopilotChat,
  useCopilotReadable,
} from "@copilotkit/react-core";
import { CopilotPopup } from "@copilotkit/react-ui";
import { LauncherButton } from "./copilot/launcher-button";
import { useAssistantStore } from "./copilot/assistant-store";
import { usePathname, useRouter } from "next/navigation";
import "@copilotkit/react-ui/styles.css";
import "./copilot/copilot-chat.css";
import toast from "react-hot-toast";
import { useCartStore } from "./store/cart";
import type { CartStateItem } from "@/lib/get-cart-details";
import {
  ASSISTANT_CATEGORIES as CATEGORIES,
  CATEGORY_LIST,
} from "@/lib/assistant-categories";
import { toggleFavorite } from "@/app/actions/toggle-favorite";
import {
  ActionPill,
  CartAddedCard,
  CartSummaryCard,
  ProductDetailCard,
  ProductListCard,
  ProductListSkeleton,
} from "./copilot/chat-cards";
import { OrdersCard } from "./copilot/orders-card";
import { useKeepPageScroll } from "./copilot/use-keep-page-scroll";
import { usePinChatToScreen } from "./copilot/use-pin-chat-to-screen";
import { FurnitureSetCard } from "./copilot/furniture-set-card";
import {
  activeLines,
  setTotal,
  useFurnitureSetStore,
  type ChatSet,
} from "./copilot/furniture-set-store";
import {
  selectOrders,
  toAiOrder,
  type AssistantOrder,
} from "@/lib/assistant-orders";
import { STORE } from "@/lib/store-info";
import type {
  FurnitureSet,
  SetRequest,
  SetRequestItem,
} from "@/lib/furniture-set";
import {
  FURNITURE_TYPES,
  ROOM_FURNITURE,
  ROOM_IDS,
  SET_CHANGES,
  type FurnitureType,
  type Room,
} from "@/lib/furniture-types";

// ============================================================
// Типи: те, що віддає /api/products/search?details=1
// ============================================================
type ApiProduct = {
  id: number;
  name: string;
  imageUrl: string;
  description: string | null;
  categoryId: number;
  category?: { id: number; name: string } | null;
  items?: { id: number; price: number; options: string | null; stock: number }[];
  colors?: { id: number; name: string; hex: string }[];
  additionally?: { id: number; name: string; price: number }[];
};

// ============================================================
// Типи: компактна форма, яку бачить ШІ.
// Кожен ID має «говорящу» назву (variantId / colorId / extraId),
// щоб модель не плутала ID продукту з ID варіанту.
// ============================================================
type AiVariant = {
  variantId: number;
  name: string;
  price: number;
  stock: number;
  availability: "dostępny" | "ostatnie sztuki" | "brak w magazynie";
};

type AiProduct = {
  productId: number;
  name: string;
  category: string;
  categoryId: number;
  description: string;
  imageUrl: string;
  productUrl: string;
  priceFrom: number | null;
  priceTo: number | null;
  inStock: boolean;
  variants: AiVariant[];
  colors: { colorId: number; name: string; hex: string }[];
  extras: { extraId: number; name: string; price: number }[];
};

// ============================================================
// Константи
// ============================================================
const MAX_QUANTITY_PER_CALL = 10;
const DESCRIPTION_LIMIT = 280;

// Дозволені маршрути для navigateToPage
const ALLOWED_PATHS: RegExp[] = [
  /^\/$/,
  /^\/category\/[1-9]$/,
  /^\/product\/\d+$/,
  /^\/checkout$/,
  /^\/favorites$/,
  /^\/profile$/,
];

// ============================================================
// Хелпери
// ============================================================
const formatPLN = (value: number) =>
  `${value.toLocaleString("pl-PL")} zł`;

const toAbsoluteUrl = (url: string) => {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return encodeURI(url);
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${window.location.origin}${encodeURI(path)}`;
};

const availabilityOf = (stock: number): AiVariant["availability"] => {
  if (stock <= 0) return "brak w magazynie";
  if (stock <= 3) return "ostatnie sztuki";
  return "dostępny";
};

// "Łóżka" → "lozka": для порівняння основ слів без польських діакритиків
const normalizePl = (text: string) =>
  text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Чи є запит просто назвою категорії ("sofa" для "Sofy", "stół" для "Stoły")?
// Тоді текстовий фільтр лише звужує результати — краще показати всю категорію.
const isCategoryWord = (query: string, categoryId: number) => {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  const words = normalizePl(query).split(/\s+/).filter(Boolean);
  if (!category || words.length !== 1 || words[0].length < 3) return false;
  return normalizePl(category.name).slice(0, 3) === words[0].slice(0, 3);
};

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;

const toAiProduct = (p: ApiProduct): AiProduct => {
  const variants: AiVariant[] = (p.items ?? []).map((item) => ({
    variantId: item.id,
    name: item.options?.trim() || "Standard",
    price: item.price,
    stock: item.stock,
    availability: availabilityOf(item.stock),
  }));
  const prices = variants.map((v) => v.price);

  return {
    productId: p.id,
    name: p.name,
    category: p.category?.name ?? "",
    categoryId: p.categoryId,
    description: truncate(p.description?.trim() || "Brak opisu", DESCRIPTION_LIMIT),
    imageUrl: toAbsoluteUrl(p.imageUrl),
    productUrl: `/product/${p.id}`,
    priceFrom: prices.length ? Math.min(...prices) : null,
    priceTo: prices.length ? Math.max(...prices) : null,
    inStock: variants.some((v) => v.stock > 0),
    variants,
    colors: (p.colors ?? []).map((c) => ({
      colorId: c.id,
      name: c.name,
      hex: c.hex,
    })),
    extras: (p.additionally ?? []).map((a) => ({
      extraId: a.id,
      name: a.name,
      price: a.price,
    })),
  };
};

const fetchProducts = async (
  params: Record<string, string | number | boolean | undefined>,
): Promise<AiProduct[]> => {
  const qs = new URLSearchParams({ details: "1" });
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || value === false) continue;
    qs.set(key, String(value));
  }

  const response = await fetch(`/api/products/search?${qs.toString()}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Search failed: ${response.status}`);

  const data = (await response.json()) as ApiProduct[];
  return Array.isArray(data) ? data.map(toAiProduct) : [];
};

const describeVariants = (p: AiProduct) =>
  p.variants
    .map(
      (v) =>
        `variantId ${v.variantId} = "${v.name}" ${formatPLN(v.price)} (${v.availability}, stock ${v.stock})`,
    )
    .join("; ");

const describeColors = (p: AiProduct) =>
  p.colors.map((c) => `colorId ${c.colorId} = "${c.name}"`).join("; ");

const describeExtras = (p: AiProduct) =>
  p.extras
    .map((e) => `extraId ${e.extraId} = "${e.name}" +${formatPLN(e.price)}`)
    .join("; ");

// Версія товару для моделі: без фото та посилань (їх показують картки),
// інакше модель починає дублювати картки Markdown-списками з картинками.
const toLlmProduct = ({ imageUrl, productUrl, ...rest }: AiProduct) => ({
  ...rest,
  description: truncate(rest.description, 140),
});

const CARD_REPLY_RULE =
  "VISUAL CARDS WITH PHOTOS, PRICES, COLORS AND AVAILABILITY ARE ALREADY DISPLAYED to the user above your reply. " +
  "Do NOT list the products, variants, prices or colors again and do NOT use images or links. " +
  "Reply with max 2 short sentences: recommend 1-2 products and why, then ask one question.";

// Результат екшену може прийти як об'єкт або як JSON-рядок
function parseResult<T>(result: unknown): T | null {
  if (!result) return null;
  if (typeof result === "string") {
    try {
      return JSON.parse(result) as T;
    } catch {
      return null; // звичайний текст (ERROR / NEED_USER_CHOICE)
    }
  }
  return result as T;
}

// Позиції кошика для картки showCart
const toCartLines = (items: CartStateItem[]) =>
  items.map((item) => {
    const extras = item.additionally ?? [];
    const unitPrice =
      (item.price ?? item.productItem?.price ?? 0) +
      extras.reduce((sum, e) => sum + (e.price ?? 0), 0);
    const quantity = item.quantity || 1;
    return {
      cartItemId: item.id,
      name: item.name || item.productItem?.product?.name || "Produkt",
      variant: item.productItem?.options || "Standard",
      color: item.color?.name ?? null,
      colorHex: item.color?.hex ?? null,
      imageUrl: item.imageUrl,
      extras: extras.map((e) => e.name),
      quantity,
      lineTotal: formatPLN(unitPrice * quantity),
    };
  });

const ROOM_FURNITURE_LIST = ROOM_IDS.map(
  (room) => `${room} = ${ROOM_FURNITURE[room].join(", ")}`,
).join("; ");

const toPieces = (quantity: unknown) =>
  Math.max(1, Math.floor(Number(quantity) || 1));

/**
 * Просить сервер підібрати комплект, показує картку і повертає моделі опис.
 * previous — комплект, який змінюємо: кольори, вибрані в ньому, зберігаються.
 */
async function showFurnitureSet(request: SetRequest, previous?: ChatSet) {
  try {
    const response = await fetch("/api/furniture-set", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    if (response.status === 400) {
      const { message } = await response.json();
      return `ERROR: Wrong parameters: ${message}. Fix them and call the tool again.`;
    }
    if (!response.ok) throw new Error(`Set failed: ${response.status}`);

    const result = (await response.json()) as FurnitureSet;
    const missing = result.missing.map((m) => ({
      furniture: m.label,
      reason:
        m.cheapest === null
          ? "out of stock"
          : `does not fit the budget, costs from ${formatPLN(m.cheapest)}`,
    }));
    if (result.lines.length === 0) {
      return {
        setId: null,
        missing,
        hint: "Nothing fits this budget. Tell the user the lowest prices and ask about a higher budget.",
      };
    }

    const { id } = useFurnitureSetStore.getState().create({
      room: request.room,
      budget: request.budget,
      missing: result.missing,
      lines: result.lines.map((line) => ({
        ...line,
        colorId:
          previous?.lines.find((old) => old.variantId === line.variantId)
            ?.colorId ?? line.colorId,
        removed: false,
        addedQuantity: 0,
      })),
    });

    return {
      REPLY_RULE:
        "A CARD WITH THE WHOLE SET (photos, prices, total, color choice, 'add everything' button) IS ALREADY DISPLAYED above your reply. " +
        "Do NOT list the products or prices again. Reply with max 2 short sentences: one thing that makes the set good, what did not fit or could not be changed (if anything), then ask whether to change something.",
      setId: id,
      budget: formatPLN(request.budget),
      total: formatPLN(result.total),
      unspentBudget: formatPLN(request.budget - result.total),
      // Різницю теж рахуємо тут: модель у відніманні помиляється
      comparedToPreviousSet: previous && describeDifference(result.total - setTotal(previous)),
      products: result.lines.map((l) => ({
        type: l.type,
        name: l.name,
        variant: l.variant,
        quantity: l.quantity,
        price: formatPLN(l.unitPrice * l.quantity),
      })),
      missing,
      couldNotChange: result.unchanged.length
        ? `${result.unchanged.join(", ")}: nothing in the shop matches the request within the budget, the previous product stays`
        : undefined,
    };
  } catch (error) {
    console.error("[Copilot] showFurnitureSet", error);
    return "ERROR: Could not put the set together right now. Apologize and offer to search for single products.";
  }
}

const describeDifference = (difference: number) =>
  difference === 0
    ? "same total"
    : `${formatPLN(Math.abs(difference))} ${difference < 0 ? "cheaper" : "more expensive"}`;

const renderFurnitureSet = ({
  status,
  result,
}: {
  status: string;
  result?: unknown;
}) => {
  if (status !== "complete") return <ProductListSkeleton rows={4} />;
  const data = parseResult<{ setId?: string | null }>(result);
  return data?.setId ? <FurnitureSetCard setId={data.setId} /> : <></>;
};

// Швидкі підказки під полем вводу (статичні — без зайвих запитів до моделі)
/** Слова, які підходять до всього каталогу й нічого не звужують */
const GENERIC_QUERY = /^(mebel|mebl(e|i|ach|ami)|produkt(y|ów|u)?|furniture)$/i;

const SUGGESTIONS = [
  { title: "🏠 Salon do 6000 zł", message: "Urządź mi salon do 6000 zł" },
  { title: "🛋️ Najtańsze sofy", message: "Pokaż najtańsze sofy" },
  { title: "🍽️ Stoły do 1500 zł", message: "Pokaż stoły do 1500 zł" },
  { title: "🛒 Mój koszyk", message: "Co mam w koszyku?" },
  { title: "📦 Moje zamówienie", message: "Gdzie jest moje zamówienie?" },
];

// ============================================================
// Екшени та контекст для ШІ
// ============================================================
function FurnitureBotActions() {
  const router = useRouter();
  const pathname = usePathname();

  const addCartItem = useCartStore((s) => s.addCartItem);
  const removeCartItem = useCartStore((s) => s.removeCartItem);
  const updateItemQuantity = useCartStore((s) => s.updateItemQuantity);
  const fetchCartItems = useCartStore((s) => s.fetchCartItems);
  const cartItems = useCartStore((s) => s.items);
  const cartTotal = useCartStore((s) => s.totalAmount);

  // Кеш товарів, які ШІ вже бачив (productId → дані).
  // Потрібен як запасний варіант, якщо повторний запит під час addToCart впаде.
  const seenProducts = React.useRef(new Map<number, AiProduct>());
  const rememberProducts = React.useCallback((products: AiProduct[]) => {
    products.forEach((p) => seenProducts.current.set(p.productId, p));
  }, []);

  // Замовлення для картки showOrders (orderId → дані з /api/orders)
  const seenOrders = React.useRef(new Map<number, AssistantOrder>());

  // Гарантуємо, що бот бачить кошик навіть на сторінках без хедера
  React.useEffect(() => {
    fetchCartItems();
  }, [fetchCartItems]);

  // ==========================================
  // КОНТЕКСТ: КОШИК
  // ==========================================
  const cartContext = React.useMemo(() => {
    const items = (cartItems ?? []).map((item) => {
      const extras = item.additionally ?? [];
      const extrasPrice = extras.reduce((sum, e) => sum + (e.price ?? 0), 0);
      const unitPrice = (item.price ?? item.productItem?.price ?? 0) + extrasPrice;
      const quantity = item.quantity || 1;

      return {
        cartItemId: item.id,
        productId: item.productItem?.product?.id,
        name: item.name || item.productItem?.product?.name || "Produkt",
        variant: item.productItem?.options || "Standard",
        color: item.color?.name ?? null,
        extras: extras.map((e) => `${e.name} (+${formatPLN(e.price)})`),
        unitPrice: formatPLN(unitPrice),
        quantity,
        lineTotal: formatPLN(unitPrice * quantity),
      };
    });

    return {
      itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
      positions: items.length,
      total: formatPLN(cartTotal || 0),
      isEmpty: items.length === 0,
      items,
    };
  }, [cartItems, cartTotal]);

  useCopilotReadable({
    description:
      "The user's current shopping cart (koszyk): positions with cartItemId, variant, color, extras, unit price, quantity, line total and the cart grand total. The same product in different colors is a separate position. Always up to date.",
    value: cartContext,
  });

  // ==========================================
  // КОНТЕКСТ: ПОТОЧНА СТОРІНКА
  // ==========================================
  const pageContext = React.useMemo(() => {
    const productMatch = pathname?.match(/^\/product\/(\d+)/);
    const categoryMatch = pathname?.match(/^\/category\/(\d+)/);
    const categoryId = categoryMatch ? Number(categoryMatch[1]) : undefined;

    return {
      path: pathname,
      viewingProductId: productMatch ? Number(productMatch[1]) : null,
      viewingCategory: categoryId
        ? CATEGORIES.find((c) => c.id === categoryId) ?? null
        : null,
      hint: productMatch
        ? 'The user is looking at a product page. If they say "this product" / "ten produkt", call getProductDetails with viewingProductId.'
        : undefined,
    };
  }, [pathname]);

  useCopilotReadable({
    description: "The page the user is currently viewing in the store.",
    value: pageContext,
  });

  useCopilotReadable({
    description: "Store categories (id → name). Use the id for searchFurniture.categoryId and for /category/{id}.",
    value: CATEGORIES,
  });

  // ==========================================
  // 1. НАВІГАЦІЯ
  // ==========================================
  useCopilotAction({
    name: "navigateToPage",
    description: `Navigates the user to a page of the store (leaves the current page).
DO NOT use it to show or list products ("pokaż łóżka", "jakie macie krzesła?") — use searchFurniture for that, it shows cards in the chat.
Use it ONLY when the user explicitly asks to GO to / open a page ("przejdź do…", "otwórz stronę…", "do kasy") or after a failed search.
Allowed paths ONLY:
- '/' home
- '/category/{id}' category (${CATEGORY_LIST})
- '/product/{productId}' product page — ONLY if the user explicitly asks to open the page (otherwise use getProductDetails)
- '/checkout' cart & payment (NEVER '/cart')
- '/favorites' wishlist
- '/profile' user profile`,
    parameters: [
      {
        name: "path",
        type: "string",
        description: "One of the allowed paths, e.g. '/category/1' or '/checkout'.",
        required: true,
      },
    ],
    handler: async ({ path }) => {
      let target = String(path || "").trim();
      if (/^\/(cart|card|koszyk|basket)\/?$/i.test(target)) target = "/checkout";
      target = target.replace(/\/+$/, "") || "/";

      if (!ALLOWED_PATHS.some((re) => re.test(target))) {
        return `ERROR: "${path}" is not an allowed path. Use one of: /, /category/1-9, /product/{productId}, /checkout, /favorites, /profile.`;
      }

      router.push(target);
      return `Navigated to ${target}.`;
    },
  });

  // ==========================================
  // 2. ПОШУК ТОВАРІВ
  // ==========================================
  useCopilotAction({
    name: "searchFurniture",
    description: `Searches the furniture catalog and returns full product data: variants (variantId, name, price, stock), colors (colorId), extras (extraId), price range and availability.
Use a short Polish word stem as query (e.g. "kanap", "stół", "łóż") and/or categoryId. Without both it searches the whole catalog, but then sort "price_asc"/"price_desc" or a price limit is required.
Use sort "price_asc" for the cheapest, "price_desc" for the most expensive, maxPrice/minPrice for budgets.`,
    parameters: [
      {
        name: "query",
        type: "string",
        description:
          "Polish keyword or stem (e.g. 'kanap', 'sofa', 'stół kawowy'). Leave empty when browsing a whole category.",
        required: false,
      },
      {
        name: "categoryId",
        type: "number",
        description: `Category filter: ${CATEGORY_LIST}.`,
        required: false,
      },
      {
        name: "sort",
        type: "string",
        enum: ["relevance", "price_asc", "price_desc"],
        description: "Result order. Default 'relevance'.",
        required: false,
      },
      {
        name: "minPrice",
        type: "number",
        description: "OMIT unless the user stated a minimum price. Minimum price in zł.",
        required: false,
      },
      {
        name: "maxPrice",
        type: "number",
        description: "OMIT unless the user stated a budget (e.g. 'do 2000 zł'). Maximum price in zł.",
        required: false,
      },
      {
        name: "onlyInStock",
        type: "boolean",
        description: "OMIT unless the user explicitly asks only for available products. Out-of-stock info is useful, so do not filter it by default.",
        required: false,
      },
      {
        name: "limit",
        type: "number",
        description: "OMIT in most cases (default 12). Max number of products, 3-30.",
        required: false,
      },
    ],
    handler: async ({ query, categoryId: rawCategoryId, sort, minPrice, maxPrice, onlyInStock, limit }) => {
      // Модель любить заповнювати необов'язкові поля «про всяк випадок»
      // (categoryId=0, minPrice=0, limit=1 …) — відкидаємо значення, що лише
      // звужують пошук.
      const categoryId =
        rawCategoryId && rawCategoryId > 0 ? rawCategoryId : undefined;
      const cleanMin = minPrice && minPrice > 0 ? minPrice : undefined;
      const cleanMax = maxPrice && maxPrice > 0 ? maxPrice : undefined;
      const cleanLimit = limit ? Math.min(Math.max(limit, 3), 30) : undefined;

      let cleanQuery = String(query ?? "").trim();
      if (
        GENERIC_QUERY.test(cleanQuery) ||
        (cleanQuery && categoryId && isCategoryWord(cleanQuery, categoryId))
      ) {
        cleanQuery = "";
      }

      // «Щось недороге»: увесь каталог, але лише коли є за чим добирати
      const byPrice =
        sort === "price_asc" ||
        sort === "price_desc" ||
        cleanMin !== undefined ||
        cleanMax !== undefined;
      if (!cleanQuery && !categoryId && !byPrice) {
        return `ERROR: Provide a query, a categoryId, a price sort or a price limit. Categories: ${CATEGORY_LIST}. If the user's request is too vague, ask which category they are interested in.`;
      }

      try {
        const products = await fetchProducts({
          query: cleanQuery,
          categoryId,
          sort: sort && sort !== "relevance" ? sort : undefined,
          minPrice: cleanMin,
          maxPrice: cleanMax,
          inStock: onlyInStock ? 1 : undefined,
          limit: cleanLimit,
        });

        if (products.length === 0) {
          return {
            resultsCount: 0,
            products: [],
            hint: cleanQuery
              ? `Nothing matched "${cleanQuery}". Retry with a shorter stem or only a categoryId (${CATEGORY_LIST}), or relax price filters.`
              : "No products match the filters. Relax the filters or offer another category.",
          };
        }

        rememberProducts(products);

        return {
          REPLY_RULE: CARD_REPLY_RULE,
          resultsCount: products.length,
          currency: "PLN (zł)",
          sort: sort || "relevance",
          products: products.map(toLlmProduct),
          reminder:
            "Use ONLY these prices and IDs. When adding to cart use productId + variantId + colorId + extraIds from the same product.",
        };
      } catch (error) {
        console.error("[Copilot] searchFurniture", error);
        return "ERROR: The catalog is temporarily unavailable. Apologize and offer to open the category page with navigateToPage.";
      }
    },
    render: ({ status, result }) => {
      if (status !== "complete") return <ProductListSkeleton />;
      const data = parseResult<{ products?: { productId: number }[] }>(result);
      // Повні дані (з фото) беремо з кешу на клієнті
      const products = (data?.products ?? [])
        .map((p) => seenProducts.current.get(p.productId))
        .filter((p): p is AiProduct => Boolean(p));
      if (!products.length) return <></>;
      return <ProductListCard products={products} />;
    },
  });

  // ==========================================
  // 3. ДЕТАЛІ ОДНОГО ТОВАРУ
  // ==========================================
  useCopilotAction({
    name: "getProductDetails",
    description:
      "Returns fresh, complete data for one product by productId (variants with price & stock, colors, extras). Use it for the product the user is currently viewing or to double-check stock.",
    parameters: [
      { name: "productId", type: "number", description: "The productId.", required: true },
    ],
    handler: async ({ productId }) => {
      try {
        const [product] = await fetchProducts({ productId });
        if (!product) return `ERROR: Product ${productId} does not exist. Use searchFurniture.`;
        rememberProducts([product]);
        return {
          REPLY_RULE:
            "A DETAILED PRODUCT CARD (photo, all variants with prices, colors, extras) IS ALREADY DISPLAYED above your reply. " +
            "Do NOT repeat variants, prices, colors or extras. Reply with max 2 short sentences, e.g. one highlight + ask which variant and color the user wants.",
          product: toLlmProduct(product),
        };
      } catch (error) {
        console.error("[Copilot] getProductDetails", error);
        return "ERROR: Could not load the product right now.";
      }
    },
    render: ({ status, result }) => {
      if (status !== "complete") return <ProductListSkeleton rows={1} />;
      const data = parseResult<{ product?: { productId: number } }>(result);
      const product = data?.product && seenProducts.current.get(data.product.productId);
      if (!product) return <></>;
      return <ProductDetailCard product={product} />;
    },
  });

  // ==========================================
  // 4. ДОДАВАННЯ В КОШИК (з валідацією всіх ID)
  // ==========================================
  useCopilotAction({
    name: "addToCart",
    description: `Adds a product to the cart. Call ONLY after the user has chosen the variant (and color, if the product has several).
The variant/color MUST be exactly what the user asked for — if it is unavailable, ask the user before choosing a replacement.
All IDs must come from the SAME product's data returned by searchFurniture/getProductDetails.
The handler validates everything; if it returns "ERROR", fix the IDs or ask the user — never claim success.`,
    parameters: [
      {
        name: "productId",
        type: "number",
        description: "product.productId",
        required: true,
      },
      {
        name: "variantId",
        type: "number",
        description: "product.variants[].variantId of the chosen variant (NOT the productId).",
        required: true,
      },
      {
        name: "colorId",
        type: "number",
        description: "product.colors[].colorId of the chosen color. Omit if the product has no colors.",
        required: false,
      },
      {
        name: "userChoseVariant",
        type: "boolean",
        description:
          "true ONLY if the user explicitly named this variant (size/version) in the conversation. false if you picked it yourself.",
        required: true,
      },
      {
        name: "userChoseColor",
        type: "boolean",
        description:
          "true ONLY if the user explicitly named this color in the conversation. false if you picked it yourself or the user didn't mention a color.",
        required: true,
      },
      {
        name: "extraIds",
        type: "number[]",
        description: "product.extras[].extraId values the user selected. [] if none.",
        required: false,
      },
      {
        name: "quantity",
        type: "number",
        description: "How many pieces (default 1).",
        required: false,
      },
    ],
    handler: async ({
      productId,
      variantId,
      colorId,
      userChoseVariant,
      userChoseColor,
      extraIds,
      quantity,
    }) => {
      // 1. Свіжі дані товару (актуальний stock), з кешем як запасним варіантом
      let product: AiProduct | undefined;
      try {
        [product] = await fetchProducts({ productId });
        if (product) rememberProducts([product]);
      } catch {
        product = seenProducts.current.get(productId);
      }

      // Модель могла переплутати productId і variantId — шукаємо по кешу
      if (!product) {
        product = Array.from(seenProducts.current.values()).find((p) =>
          p.variants.some((v) => v.variantId === variantId),
        );
      }

      if (!product) {
        return `ERROR: Product ${productId} not found. Call searchFurniture first and use its productId.`;
      }

      // 2. Варіант
      let variant = product.variants.find((v) => v.variantId === variantId);
      if (!variant && product.variants.length === 1) variant = product.variants[0];
      if (!variant) {
        return `ERROR: variantId ${variantId} does not belong to "${product.name}" (productId ${product.productId}). Valid variants: ${describeVariants(product)}. Pick the one the user chose by name, or ask the user.`;
      }

      // Модель не має права сама обирати варіант/колір, якщо їх кілька
      const availableVariants = product.variants.filter((v) => v.stock > 0);
      if (availableVariants.length > 1 && userChoseVariant !== true) {
        return `NEED_USER_CHOICE: Do not pick the variant yourself. Ask the user which variant of "${product.name}" they want: ${availableVariants
          .map((v) => `"${v.name}" ${formatPLN(v.price)}`)
          .join(", ")}.${product.colors.length > 1 ? ` Also ask about the color: ${product.colors.map((c) => c.name).join(", ")}.` : ""}`;
      }

      if (variant.stock <= 0) {
        const alternatives = product.variants.filter((v) => v.stock > 0);
        return `ERROR: Variant "${variant.name}" of "${product.name}" is out of stock. ${
          alternatives.length
            ? `Available variants: ${alternatives.map((v) => `"${v.name}" ${formatPLN(v.price)}`).join(", ")}. Ask the user if one of these suits them.`
            : "No variant of this product is in stock — suggest a similar product."
        }`;
      }

      // 3. Колір
      let color = product.colors.find((c) => c.colorId === colorId);
      if (!color && product.colors.length === 1) color = product.colors[0];
      if (colorId != null && !color) {
        return `ERROR: colorId ${colorId} does not belong to "${product.name}". Valid colors: ${describeColors(product)}.`;
      }
      if (product.colors.length > 1 && (!color || userChoseColor !== true)) {
        return `NEED_USER_CHOICE: "${product.name}" is available in several colors — ask the user to choose one: ${product.colors.map((c) => c.name).join(", ")}. Then call addToCart again with the colorId (${describeColors(product)}).`;
      }

      // 4. Додатки
      const requestedExtras = Array.from(new Set((extraIds ?? []).map(Number)));
      const invalidExtras = requestedExtras.filter(
        (id) => !product!.extras.some((e) => e.extraId === id),
      );
      if (invalidExtras.length) {
        return `ERROR: extraIds [${invalidExtras.join(", ")}] are not available for "${product.name}". ${
          product.extras.length ? `Valid extras: ${describeExtras(product)}.` : "This product has no extras — send []."
        }`;
      }
      const extras = product.extras.filter((e) => requestedExtras.includes(e.extraId));

      // 5. Кількість (обмежена залишком на складі)
      const wanted = Math.max(1, Math.floor(Number(quantity) || 1));
      const qty = Math.min(wanted, variant.stock, MAX_QUANTITY_PER_CALL);

      // 6. Додавання (API кошика збільшує кількість на 1 за запит)
      for (let i = 0; i < qty; i++) {
        await addCartItem({
          productItemId: variant.variantId,
          additionally: extras.map((e) => e.extraId),
          colorId: color?.colorId,
        });

        // Стор ковтає помилки і ставить прапорець error — перевіряємо його
        const { error, errorMessage } = useCartStore.getState();
        if (error) {
          toast.error(errorMessage ?? "Nie udało się dodać produktu do koszyka");
          // errorMessage = відмова сервера (зазвичай брак на складі), інакше — збій
          const reason = errorMessage
            ? `The shop refused: "${errorMessage}". Explain this to the user.`
            : "The cart service failed. Apologize and suggest trying again or adding the product from its page.";
          return i === 0
            ? `ERROR: ${reason}`
            : `PARTIAL: Only ${i} of ${qty} pieces were added. ${reason}`;
        }
      }

      const unitPrice = variant.price + extras.reduce((s, e) => s + e.price, 0);
      const label = [product.name, variant.name !== "Standard" ? variant.name : null, color?.name]
        .filter(Boolean)
        .join(", ");

      toast.success(`Dodano do koszyka: ${label} 🛒`);

      return {
        status: "SUCCESS",
        added: {
          product: product.name,
          variant: variant.name,
          color: color?.name ?? null,
          extras: extras.map((e) => `${e.name} (+${formatPLN(e.price)})`),
          quantity: qty,
          unitPrice: formatPLN(unitPrice),
          lineTotal: formatPLN(unitPrice * qty),
        },
        cartTotal: formatPLN(useCartStore.getState().totalAmount || 0),
        card: { imageUrl: product.imageUrl, colorHex: color?.hex ?? null },
        note:
          wanted > qty
            ? `Only ${qty} pieces could be added (stock / per-request limit). Tell the user.`
            : undefined,
        next: "A confirmation card is already shown. Reply with ONE short sentence (suggest a matching extra or ask about checkout).",
      };
    },
    render: ({ status, result }) => {
      if (status !== "complete") return <ActionPill text="Dodaję do koszyka…" />;
      const data = parseResult<{
        status?: string;
        added?: {
          product: string;
          variant: string;
          color: string | null;
          extras: string[];
          quantity: number;
          lineTotal: string;
        };
        cartTotal?: string;
        card?: { imageUrl?: string; colorHex?: string | null };
      }>(result);
      // Помилки / NEED_USER_CHOICE — нічого не малюємо, бот сам поставить питання
      if (data?.status !== "SUCCESS" || !data.added) return <></>;
      return (
        <CartAddedCard
          name={data.added.product}
          variant={data.added.variant}
          color={data.added.color}
          colorHex={data.card?.colorHex}
          extras={data.added.extras}
          quantity={data.added.quantity}
          lineTotal={data.added.lineTotal}
          cartTotal={data.cartTotal ?? ""}
          imageUrl={data.card?.imageUrl}
        />
      );
    },
  });

  // ==========================================
  // 4a. КОМПЛЕКТ ПІД БЮДЖЕТ
  // ==========================================
  useCopilotAction({
    name: "buildFurnitureSet",
    description: `Puts together a NEW set of furniture for a room within a budget and shows it as a card with the total and an "add everything" button.
YOU decide which furniture types the set needs and their order of importance; the shop picks the best in-stock products, variants and colors and does the maths.
Use it for "urządź salon do 6000 zł", "skompletuj sypialnię", "biurko i krzesło do 1000 zł", or for the same set with another budget or tone.`,
    parameters: [
      { name: "budget", type: "number", description: "Total budget in zł, as stated by the user.", required: true },
      {
        name: "items",
        type: "object[]",
        description:
          "1-8 furniture types, MOST IMPORTANT FIRST: if the budget is too small, the last ones are dropped. Each type once. " +
          `Unless the user names the furniture, pick 3-5 types ONLY from the list for the room: ${ROOM_FURNITURE_LIST}.`,
        required: true,
        attributes: [
          { name: "type", type: "string", enum: FURNITURE_TYPES, description: "Furniture type.", required: true },
          { name: "quantity", type: "number", description: "Pieces, default 1 (e.g. 4 dining chairs).", required: false },
        ],
      },
      { name: "room", type: "string", enum: ROOM_IDS, description: "Room the set is for, if known.", required: false },
      {
        name: "tone",
        type: "string",
        enum: ["any", "light", "dark"],
        description: "'any' unless the user explicitly asked for light or dark furniture.",
        required: false,
      },
      {
        name: "cheapest",
        type: "boolean",
        description: "true ONLY if the user wants it as cheap as possible.",
        required: false,
      },
    ],
    handler: async ({ budget, items, room, tone, cheapest }) => {
      // Той самий тип двічі — це кількість, а не два рядки
      const quantities = new Map<FurnitureType, number>();
      for (const item of items ?? []) {
        const type = item.type as FurnitureType;
        quantities.set(type, (quantities.get(type) ?? 0) + toPieces(item.quantity));
      }
      return showFurnitureSet({
        budget,
        items: Array.from(quantities, ([type, quantity]) => ({ type, quantity })),
        // Модель інколи шле порожній рядок замість пропущеного поля
        room: (room as Room) || undefined,
        tone: tone === "light" || tone === "dark" ? tone : undefined,
        cheapest,
      });
    },
    render: renderFurnitureSet,
  });

  useCopilotAction({
    name: "changeFurnitureSet",
    description: `Changes some furniture in a set that is already shown and displays the new card. Everything not listed in "changes" stays exactly the same (product, variant and color).
Use it for "tańszy fotel", "inna sofa", "bez regału", "dodaj jeszcze komodę".`,
    parameters: [
      { name: "setId", type: "string", description: "setId of the set to change (the latest one by default).", required: true },
      {
        name: "changes",
        type: "object[]",
        description: "Only the furniture types the user wants changed.",
        required: true,
        attributes: [
          { name: "type", type: "string", enum: FURNITURE_TYPES, description: "Furniture type.", required: true },
          {
            name: "action",
            type: "string",
            enum: [...SET_CHANGES, "remove", "add"],
            description:
              "cheaper = lower price; better = bigger or higher class; different = another product; remove = take it out; add = a type the set does not have yet, or another number of pieces.",
            required: true,
          },
          { name: "quantity", type: "number", description: "Only for 'add': how many pieces in total, default 1.", required: false },
        ],
      },
      { name: "budget", type: "number", description: "OMIT unless the user changed the budget.", required: false },
    ],
    handler: async ({ setId, changes, budget }) => {
      const previous = useFurnitureSetStore.getState().sets[setId];
      if (!previous) return `ERROR: There is no set "${setId}". Use buildFurnitureSet.`;

      const actions = new Map(
        (changes ?? []).map((c) => [c.type as FurnitureType, c]),
      );
      const items: SetRequestItem[] = [];
      for (const line of previous.lines) {
        const wanted = actions.get(line.type);
        actions.delete(line.type);
        if (wanted?.action === "remove" || (line.removed && !wanted)) continue;
        items.push({
          type: line.type,
          quantity: wanted?.action === "add" ? toPieces(wanted.quantity) : line.quantity,
          currentVariantId: line.variantId,
          change: SET_CHANGES.find((change) => change === wanted?.action),
        });
      }
      // Решта — типи, яких у комплекті ще немає
      actions.forEach(({ action, quantity }, type) => {
        if (action !== "remove") items.push({ type, quantity: toPieces(quantity) });
      });
      if (items.length === 0) return "ERROR: The set would be empty. Ask the user what they want instead.";

      return showFurnitureSet(
        { budget: budget || previous.budget, items, room: previous.room },
        previous,
      );
    },
    render: renderFurnitureSet,
  });

  useCopilotAction({
    name: "addSetToCart",
    description:
      "Adds a whole set shown in the chat to the cart, exactly as the user sees it in the card (including colors they changed and products they removed there). Use it when the user agrees to take the set. No need to ask about variants or colors.",
    parameters: [
      { name: "setId", type: "string", description: "setId of the latest set.", required: true },
    ],
    handler: async ({ setId }) => {
      const result = await useFurnitureSetStore.getState().addToCart(setId);
      if (!result.ok) return `ERROR: "${result.error}". Explain this to the user.`;
      const added = useFurnitureSetStore.getState().sets[setId];
      return {
        status: "SUCCESS",
        added: activeLines(added).map((l) => `${l.quantity} × ${l.name}`),
        setTotal: formatPLN(setTotal(added)),
        cartTotal: formatPLN(useCartStore.getState().totalAmount || 0),
        next: "Reply with ONE short sentence and offer to go to checkout.",
      };
    },
    render: ({ status }) =>
      status === "complete" ? <></> : <ActionPill text="Dodaję zestaw do koszyka…" />,
  });

  // ==========================================
  // 4b. ПОКАЗАТИ КОШИК (картка)
  // ==========================================
  useCopilotAction({
    name: "showCart",
    description:
      "Shows the user's cart as a visual card (photos, variants, colors, extras, totals). Use for 'co mam w koszyku?' / 'pokaż koszyk'.",
    parameters: [],
    handler: async () => {
      await fetchCartItems();
      const { items, totalAmount } = useCartStore.getState();
      return {
        total: formatPLN(totalAmount || 0),
        lines: toCartLines(items),
        next: "The cart card is already shown. Add at most one short sentence.",
      };
    },
    render: ({ status, result }) => {
      if (status !== "complete") return <ActionPill text="Sprawdzam koszyk…" />;
      const data = parseResult<{ total: string; lines: ReturnType<typeof toCartLines> }>(result);
      if (!data?.lines) return <></>;
      return <CartSummaryCard lines={data.lines} total={data.total} />;
    },
  });

  // ==========================================
  // 4c. ЗАМОВЛЕННЯ Й ПОВЕРНЕННЯ
  // Чиї це замовлення, вирішує сервер за сесією: модель може попросити лише
  // номер, і чужий номер просто не знайдеться.
  // ==========================================
  useCopilotAction({
    name: "showOrders",
    description:
      "Shows the logged-in user's OWN orders and returns as a card: status, products, total, return status. Use for 'gdzie jest moje zamówienie?', 'co z moim zwrotem?', 'co ostatnio kupiłem?', 'czy mogę jeszcze zwrócić…?'. Call it every time the user asks, the status may have changed.",
    parameters: [
      {
        name: "orderId",
        type: "number",
        description: "OMIT unless the user gave an order number (e.g. '#25').",
        required: false,
      },
      {
        name: "onlyReturns",
        type: "boolean",
        description:
          "true ONLY if the user asks about a return (zwrot) they have already requested.",
        required: false,
      },
    ],
    handler: async ({ orderId, onlyReturns }) => {
      const contact = `${STORE.email}, ${STORE.phone}`;
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        if (response.status === 401) {
          return `NOT_LOGGED_IN: Orders are visible only after logging in. Ask the user to log in with the "Zaloguj się" button at the top of the page and ask again. An order placed without an account is not visible here: for that one they should contact the shop with the order number (${contact}).`;
        }
        if (!response.ok) throw new Error(`Orders failed: ${response.status}`);

        const orders = (await response.json()) as AssistantOrder[];
        if (orders.length === 0) {
          return `NO_ORDERS: This account has no orders. If the user ordered without an account, they should contact the shop with the order number (${contact}).`;
        }

        const { shown, hidden } = selectOrders(orders, { orderId, onlyReturns });
        if (shown.length === 0) {
          return onlyReturns
            ? "NOT_FOUND: The user has no such return. A return is requested in the profile, at the delivered order ('Zwróć produkty')."
            : `NOT_FOUND: There is no order #${orderId} on this account. Ask the user to check the number; an order placed without an account is handled by the shop (${contact}).`;
        }

        shown.forEach((order) => seenOrders.current.set(order.id, order));
        return {
          REPLY_RULE:
            "A CARD WITH THESE ORDERS (number, status, products, total, returns) IS ALREADY DISPLAYED above your reply. " +
            "Reply with max 2 short sentences in the user's language: what the status means and what happens next. " +
            "Talk about the newest order unless the user asked about another one. Never promise a delivery date that is not here.",
          orders: shown.map((order) => toAiOrder(order)),
          olderOrdersInProfile: hidden || undefined,
        };
      } catch (error) {
        console.error("[Copilot] showOrders", error);
        return "ERROR: Could not load the orders right now. Apologize and offer to open the profile (/profile).";
      }
    },
    render: ({ status, result }) => {
      if (status !== "complete") return <ActionPill text="Sprawdzam zamówienia…" />;
      const data = parseResult<{ orders?: { orderId: number }[] }>(result);
      const orders = (data?.orders ?? [])
        .map((o) => seenOrders.current.get(o.orderId))
        .filter((o): o is AssistantOrder => Boolean(o));
      return orders.length ? <OrdersCard orders={orders} /> : <></>;
    },
  });

  // ==========================================
  // 5. ВИДАЛЕННЯ / ЗМІНА КІЛЬКОСТІ В КОШИКУ
  // ==========================================
  useCopilotAction({
    name: "removeFromCart",
    description: "Removes a position from the cart. Use cartItemId from the cart context.",
    parameters: [
      { name: "cartItemId", type: "number", description: "cart.items[].cartItemId", required: true },
    ],
    handler: async ({ cartItemId }) => {
      const item = useCartStore.getState().items.find((i) => i.id === cartItemId);
      if (!item) return `ERROR: cartItemId ${cartItemId} is not in the cart. Check the cart context.`;

      await removeCartItem(cartItemId);
      if (useCartStore.getState().error) return "ERROR: Could not remove the item. Try again.";

      toast.success(`${item.name} usunięto z koszyka`);
      return `Removed "${item.name}". New cart total: ${formatPLN(useCartStore.getState().totalAmount || 0)}.`;
    },
  });

  useCopilotAction({
    name: "updateCartItemQuantity",
    description: "Changes the quantity of a cart position. Quantity 0 removes it. Use cartItemId from the cart context.",
    parameters: [
      { name: "cartItemId", type: "number", description: "cart.items[].cartItemId", required: true },
      { name: "quantity", type: "number", description: "New quantity (0-99).", required: true },
    ],
    handler: async ({ cartItemId, quantity }) => {
      const item = useCartStore.getState().items.find((i) => i.id === cartItemId);
      if (!item) return `ERROR: cartItemId ${cartItemId} is not in the cart. Check the cart context.`;

      const qty = Math.min(Math.max(0, Math.floor(Number(quantity) || 0)), 99);
      if (qty === 0) await removeCartItem(cartItemId);
      else await updateItemQuantity(cartItemId, qty);

      const { error, errorMessage } = useCartStore.getState();
      if (error) {
        return errorMessage
          ? `ERROR: The shop refused: "${errorMessage}". Explain this to the user.`
          : "ERROR: Could not update the cart. Try again.";
      }

      toast.success(qty === 0 ? `${item.name} usunięto z koszyka` : `${item.name}: ${qty} szt.`);
      return `Updated "${item.name}" to quantity ${qty}. New cart total: ${formatPLN(useCartStore.getState().totalAmount || 0)}.`;
    },
  });

  // ==========================================
  // 6. УЛЮБЛЕНЕ (WISHLIST)
  // ==========================================
  useCopilotAction({
    name: "manageFavorites",
    description:
      "Adds a product to or removes it from the user's favorites (wishlist). Requires the user to be logged in.",
    parameters: [
      { name: "productId", type: "number", description: "product.productId", required: true },
      { name: "productName", type: "string", description: "Product name for the notification.", required: true },
      {
        name: "mode",
        type: "string",
        enum: ["add", "remove"],
        description: "'add' (default) or 'remove'.",
        required: false,
      },
    ],
    handler: async ({ productId, productName, mode }) => {
      const wantFavorite = mode !== "remove";

      try {
        // toggleFavorite перемикає стан — якщо результат не той, що треба, перемикаємо ще раз
        let result = await toggleFavorite(productId);
        if (result.success && result.isFavorite !== wantFavorite) {
          result = await toggleFavorite(productId);
        }

        if (!result.success) {
          if (result.error === "UNAUTHORIZED" || result.error === "USER_NOT_FOUND") {
            return "ERROR: The user is not logged in. Politely explain that favorites require signing in.";
          }
          return "ERROR: Server error while saving favorites. Apologize and suggest trying again.";
        }

        toast.success(
          wantFavorite
            ? `"${productName}" dodano do ulubionych ❤️`
            : `"${productName}" usunięto z ulubionych`,
        );
        router.refresh();
        return wantFavorite
          ? `"${productName}" is now in favorites. The user can see them at /favorites.`
          : `"${productName}" was removed from favorites.`;
      } catch (error) {
        console.error("[Copilot] manageFavorites", error);
        return "ERROR: Could not update favorites.";
      }
    },
  });

  return null;
}

/** Курсор у поле вводу відкритого чату, щоб можна було одразу писати.
 *  Не експортується: імпорт з цього файлу затягнув би весь CopilotKit
 *  у перший бандл (див. copilot/chat-launcher.tsx). */
const focusChatInput = () => {
  setTimeout(() => {
    document
      .querySelector<HTMLTextAreaElement>(".copilotKitInput textarea")
      ?.focus();
  }, 150);
};

/** Скільки агент має бути вільним, щоб вважати підключення завершеним:
 *  CopilotKit підключає його двічі (наш хук і вікно), і між ними буває пауза */
const READY_SETTLE_MS = 300;
/** Скільки чекаємо на сервер (після простою він прокидається кілька секунд) */
const CONNECT_TIMEOUT_MS = 30_000;

/**
 * Вікно змонтоване одразу, але закрите й сховане за спінером, доки агент
 * не підключиться. Поки CopilotKit підключається, повідомлення, надіслане
 * у вікно, губиться (агент перезаписує розмову даними з сервера), тому
 * всі прохання відкрити чат (кнопки, assistant-store) виконуються лише тепер.
 * Не підключився вчасно — вікно не відкриваємо: писати туди марно.
 */
function ChatWindow() {
  usePinChatToScreen();
  const onSetOpen = useKeepPageScroll();
  const { isAvailable, isLoading } = useCopilotChat();
  const openRequests = useAssistantStore((s) => s.openRequests);
  const requestOpen = useAssistantStore((s) => s.requestOpen);
  const reset = useAssistantStore((s) => s.reset);

  // Один раз готовий — назавжди: агент працює (isLoading) і під час відповіді,
  // а вікно тоді не повинно ховатися.
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    if (ready || !isAvailable || isLoading) return;
    const timer = setTimeout(() => setReady(true), READY_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, isAvailable, isLoading]);
  React.useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => {
      toast.error("Nie udało się połączyć z doradcą AI. Spróbuj ponownie za chwilę.");
      reset();
    }, CONNECT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready, reset]);

  // Відкриваємо вікно на кожне нове прохання, коли чат готовий.
  // CopilotPopup не дає керувати собою ззовні, тож натискаємо його кнопку.
  const handledRequests = React.useRef(0);
  React.useEffect(() => {
    if (!ready || openRequests === handledRequests.current) return;
    handledRequests.current = openRequests;
    const button = document.querySelector<HTMLButtonElement>(
      ".copilotKitPopup .copilotKitButton",
    );
    if (button && !button.classList.contains("open")) button.click();
    focusChatInput();
  }, [ready, openRequests]);

  return (
    <>
      <CopilotPopup
        // Поки чат не готовий, його кнопку заступає спінер (copilot-chat.css)
        className={ready ? undefined : "copilotKitConnecting"}
        labels={{
          title: "Next Furniture AI",
          initial:
            "Cześć! 👋 Jestem Twoim doradcą meblowym. Pomogę znaleźć meble, porównać ceny i warianty, sprawdzić dostępność i dodać produkty do koszyka. Czego szukasz?",
          placeholder: "Np. pokaż najtańsze sofy do 3000 zł",
        }}
        suggestions={SUGGESTIONS}
        onSetOpen={onSetOpen}
      />
      {!ready && <LauncherButton loading onClick={requestOpen} />}
    </>
  );
}

export function CopilotChat() {
  return (
    <CopilotKit
      runtimeUrl="/api/copilotkit"
      // Ховаємо dev-банери ("1.59.5 → 1.91.0", AG-UI inspector) — вони не для клієнтів
      showDevConsole={false}
      enableInspector={false}
    >
      <FurnitureBotActions />
      <ChatWindow />
    </CopilotKit>
  );
}
