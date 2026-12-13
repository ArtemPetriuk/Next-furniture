import type { Metadata } from "next";
import prisma from "@prisma/prisma-client";
import { parseRouteId } from "./parse-route-id";
import { formatPLN, pluralizeProducts } from "./order-summary";
import { STORE } from "./store-info";

/**
 * Публічна адреса сайту для canonical, sitemap і Open Graph.
 * SITE_URL — щоб обидва проєкти на Vercel вказували на один головний домен
 * (інакше пошуковик бачить два однакові сайти); без нього — NEXTAUTH_URL,
 * яка й так задана на кожному деплої.
 */
export const SITE_URL = (
  process.env.SITE_URL ||
  process.env.NEXTAUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/+$/, "");

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href;

export const SITE_DESCRIPTION =
  "Sklep meblowy online: sofy, stoły, szafy, łóżka, krzesła i meble ogrodowe. Wybierz wariant i kolor, dodaj montaż i zapłać online.";

/** Спільне для всіх сторінок; дочірній openGraph замінює батьківський цілком, тож розгортаємо це в кожному. */
export const OPEN_GRAPH_DEFAULTS = {
  siteName: STORE.name,
  locale: "pl_PL",
  type: "website",
} as const;

/** Прев'ю посилання в месенджерах і соцмережах (товари підставляють своє фото). */
export const DEFAULT_OG_IMAGE = {
  url: "/images/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "Next Furniture — sklep meblowy online",
};

/** Сторінки, яким не місце в пошуку. */
export const NO_INDEX: Metadata["robots"] = { index: false, follow: false };

/** Обрізає опис до ~160 символів по межі слова (Google далі все одно ріже). */
const clip = (text: string, max = 160) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, clean.lastIndexOf(" ", max - 1)).replace(/[,.;:—-]+$/, "") + "…";
};

const ensureSentence = (text: string) =>
  /[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;

/* ------------------------------------------------------------------ */
/* Товар                                                                */
/* ------------------------------------------------------------------ */

/** Для /product/[id] і модалки товару. */
export async function getProductMetadata(id: string): Promise<Metadata> {
  const productId = parseRouteId(id);
  const product =
    productId === null
      ? null
      : await prisma.product.findUnique({
          where: { id: productId },
          select: {
            id: true,
            name: true,
            description: true,
            imageUrl: true,
            images: true,
            category: { select: { name: true } },
            items: { select: { price: true } },
          },
        });

  if (!product) {
    return { title: "Nie znaleziono produktu", robots: NO_INDEX };
  }

  const minPrice = Math.min(...product.items.map((i) => i.price));
  const priceText = Number.isFinite(minPrice) ? ` od ${formatPLN(minPrice)}` : "";
  const intro = product.description ? `${ensureSentence(product.description)} ` : "";
  const base = `${intro}${product.name} (${product.category.name.toLowerCase()})${priceText} w sklepie ${STORE.name}.`;
  const tail = " Sprawdź warianty, kolory i opinie klientów.";
  // Заклик додаємо лише цілим реченням, щоб опис не обривався на півслові
  const description = base.length + tail.length <= 160 ? base + tail : clip(base);
  const url = `/product/${product.id}`;

  return {
    title: product.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OPEN_GRAPH_DEFAULTS,
      title: product.name,
      description,
      url,
      images: [product.imageUrl, ...product.images]
        .filter(Boolean)
        .slice(0, 4)
        .map((src) => ({ url: src, alt: product.name })),
    },
  };
}

type JsonLdProduct = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string;
  images: string[];
  items: { price: number; stock: number }[];
  reviews: { rating: number }[];
};

/**
 * Структуровані дані schema.org/Product: з ними Google може показати
 * в результатах ціну, наявність і зірочки рейтингу.
 */
export function productJsonLd(product: JsonLdProduct) {
  const prices = product.items.map((i) => i.price);
  const url = absoluteUrl(`/product/${product.id}`);
  const ratingCount = product.reviews.length;
  const ratingValue =
    ratingCount > 0
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / ratingCount
      : 0;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: [product.imageUrl, ...product.images].filter(Boolean).map(absoluteUrl),
    url,
    brand: { "@type": "Brand", name: STORE.name },
    ...(prices.length > 0 && {
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "PLN",
        lowPrice: Math.min(...prices),
        highPrice: Math.max(...prices),
        offerCount: prices.length,
        availability: product.items.some((i) => i.stock > 0)
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        url,
      },
    }),
    ...(ratingCount > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: Number(ratingValue.toFixed(1)),
        reviewCount: ratingCount,
        bestRating: 5,
        worstRating: 1,
      },
    }),
  };
}

/** schema.org/BreadcrumbList: Google показує цей ланцюжок замість адреси. */
export function breadcrumbJsonLd(items: { name: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.href),
    })),
  };
}

/** JSON у <script>: екрануємо "<", щоб текст із бази не закрив тег. */
export const serializeJsonLd = (data: unknown) =>
  JSON.stringify(data).replace(/</g, "\\u003c");

/* ------------------------------------------------------------------ */
/* Категорія                                                            */
/* ------------------------------------------------------------------ */

export async function getCategoryMetadata(
  id: string,
  page = 1,
): Promise<Metadata> {
  const categoryId = parseRouteId(id);
  const category =
    categoryId === null
      ? null
      : await prisma.category.findUnique({
          where: { id: categoryId },
          select: { id: true, name: true, _count: { select: { products: true } } },
        });

  if (!category) {
    return { title: "Nie znaleziono kategorii", robots: NO_INDEX };
  }

  const description = clip(
    `${category.name} w sklepie ${STORE.name}: ${pluralizeProducts(category._count.products)} w różnych wariantach i kolorach. Porównaj ceny, sprawdź opinie i zamów online.`,
  );
  // ?sortBy=… — та сама сторінка, тож canonical без нього;
  // а ?page=2 — інші товари, тому кожна сторінка канонічна сама на себе
  const url = page > 1 ? `/category/${category.id}?page=${page}` : `/category/${category.id}`;
  const title = page > 1 ? `${category.name} – strona ${page}` : category.name;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      ...OPEN_GRAPH_DEFAULTS,
      title,
      description,
      url,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}
