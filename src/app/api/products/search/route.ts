import prisma from "@prisma/prisma-client";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/products/search
 *
 * Two modes:
 *
 * 1. Basic (default) — used by the header SearchInput.
 *    `?query=sofa` → Product[] (flat model, max 5). Response format is unchanged.
 *
 * 2. Detailed — used by the AI assistant (CopilotChat).
 *    `?details=1` plus any of:
 *      query       – free text; every word must match name / description / category
 *      categoryId  – restrict to one category
 *      productId   – fetch exactly one product (used to re-validate before addToCart)
 *      minPrice    – at least one variant with price >= minPrice
 *      maxPrice    – at least one variant with price <= maxPrice
 *      inStock=1   – at least one variant with stock > 0
 *      sort        – "relevance" (default) | "price_asc" | "price_desc"
 *      limit       – 1..30 (default 12)
 *    → Product[] with `category`, `items` (variants with price & stock),
 *      `colors` and `additionally` included.
 */

const DETAILS_INCLUDE = {
  category: { select: { id: true, name: true } },
  items: {
    select: { id: true, price: true, options: true, stock: true },
    orderBy: { price: "asc" },
  },
  colors: {
    select: { id: true, name: true, hex: true },
    orderBy: { id: "asc" },
  },
  additionally: {
    select: { id: true, name: true, price: true },
    orderBy: { price: "asc" },
  },
} satisfies Prisma.ProductInclude;

type DetailedProduct = Prisma.ProductGetPayload<{
  include: typeof DETAILS_INCLUDE;
}>;

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 30;
// How many rows to pull before sorting by price in memory
// (Prisma cannot ORDER BY an aggregate of a relation).
const PRICE_SORT_POOL = 200;

const toInt = (value: string | null): number | undefined => {
  if (value === null || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : undefined;
};

const isTruthy = (value: string | null) =>
  value !== null && ["1", "true", "yes"].includes(value.toLowerCase());

// "Cheapest" compares the lowest variant price, "most expensive" the highest.
// Products without variants always go last.
const lowestPrice = (p: DetailedProduct) =>
  p.items.length ? Math.min(...p.items.map((i) => i.price)) : Infinity;
const highestPrice = (p: DetailedProduct) =>
  p.items.length ? Math.max(...p.items.map((i) => i.price)) : -Infinity;

const textCondition = (word: string): Prisma.ProductWhereInput => ({
  OR: [
    { name: { contains: word, mode: "insensitive" } },
    { description: { contains: word, mode: "insensitive" } },
    { category: { name: { contains: word, mode: "insensitive" } } },
  ],
});

async function basicSearch(query: string) {
  return prisma.product.findMany({
    where: {
      name: {
        contains: query,
        mode: "insensitive",
      },
    },
    take: 5,
  });
}

async function detailedSearch(params: URLSearchParams) {
  const query = (params.get("query") || "").trim();
  const productId = toInt(params.get("productId"));
  const categoryId = toInt(params.get("categoryId"));
  const min = toInt(params.get("minPrice"));
  const max = toInt(params.get("maxPrice"));
  const inStock = isTruthy(params.get("inStock"));
  const sort = params.get("sort") || "relevance";
  const limit = Math.min(
    Math.max(toInt(params.get("limit")) ?? DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );

  // Exact lookup by id — no other filters apply.
  if (productId !== undefined) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: DETAILS_INCLUDE,
    });
    return product ? [product] : [];
  }

  const words = query
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2)
    .slice(0, 6);

  const itemFilter: Prisma.ProductItemWhereInput = {};
  if (min !== undefined || max !== undefined) {
    itemFilter.price = {
      ...(min !== undefined && { gte: min }),
      ...(max !== undefined && { lte: max }),
    };
  }
  if (inStock) itemFilter.stock = { gt: 0 };

  const baseWhere: Prisma.ProductWhereInput = {
    ...(categoryId !== undefined && { categoryId }),
    ...(Object.keys(itemFilter).length > 0 && {
      items: { some: itemFilter },
    }),
  };

  const sortByPrice = sort === "price_asc" || sort === "price_desc";
  const take = sortByPrice ? PRICE_SORT_POOL : limit;

  const run = (textWhere: Prisma.ProductWhereInput[]) =>
    prisma.product.findMany({
      where: { AND: [baseWhere, ...textWhere] },
      include: DETAILS_INCLUDE,
      orderBy: { id: "asc" },
      take,
    });

  // Strict: every word must match. Fallback: any word matches.
  let products = await run(words.map(textCondition));
  if (products.length === 0 && words.length > 1) {
    products = await run([{ OR: words.map(textCondition) }]);
  }

  if (sortByPrice) {
    products = [...products]
      .sort((a, b) =>
        sort === "price_asc"
          ? lowestPrice(a) - lowestPrice(b)
          : highestPrice(b) - highestPrice(a),
      )
      .slice(0, limit);
  }

  return products;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;

  try {
    if (isTruthy(params.get("details"))) {
      return NextResponse.json(await detailedSearch(params));
    }

    return NextResponse.json(await basicSearch(params.get("query") || ""));
  } catch (error) {
    console.error("[PRODUCTS_SEARCH] Server error", error);
    return NextResponse.json(
      { message: "Search failed" },
      { status: 500 },
    );
  }
}
