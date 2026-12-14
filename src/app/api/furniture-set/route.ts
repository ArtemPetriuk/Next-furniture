import prisma from "@prisma/prisma-client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildFurnitureSet, type SetProduct } from "@/lib/furniture-set";
import {
  FURNITURE_TYPES,
  ROOM_IDS,
  SET_CHANGES,
  furnitureTypeCategory,
} from "@/lib/furniture-types";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  budget: z.number().positive().max(200_000),
  items: z
    .array(
      z.object({
        type: z.enum(FURNITURE_TYPES),
        quantity: z.number().int().min(1).max(10),
        currentVariantId: z.number().int().optional(),
        change: z.enum(SET_CHANGES).optional(),
      }),
    )
    .min(1)
    .max(8),
  room: z.enum(ROOM_IDS).optional(),
  tone: z.enum(["light", "dark"]).optional(),
  cheapest: z.boolean().optional(),
});

/** POST /api/furniture-set — комплект меблів під бюджет для AI-асистента */
export async function POST(req: NextRequest) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      },
      { status: 400 },
    );
  }

  try {
    const categoryIds = Array.from(
      new Set(parsed.data.items.map((i) => furnitureTypeCategory(i.type))),
    );
    const rows = await prisma.product.findMany({
      where: { categoryId: { in: categoryIds } },
      select: {
        id: true,
        name: true,
        categoryId: true,
        imageUrl: true,
        items: { select: { id: true, price: true, options: true, stock: true } },
        colors: {
          select: { id: true, name: true, hex: true },
          orderBy: { id: "asc" },
        },
        colorImages: { select: { colorId: true, imageUrl: true } },
        filterOptions: { select: { value: true } },
        reviews: { select: { rating: true } },
      },
      orderBy: { id: "asc" },
    });

    const products: SetProduct[] = rows.map(
      ({ filterOptions, reviews, ...row }) => ({
        ...row,
        rooms: filterOptions.map((option) => option.value),
        rating: {
          count: reviews.length,
          average: reviews.length
            ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
            : 0,
        },
      }),
    );

    return NextResponse.json(buildFurnitureSet(products, parsed.data));
  } catch (error) {
    console.error("[FURNITURE_SET] Server error", error);
    return NextResponse.json({ message: "Set failed" }, { status: 500 });
  }
}
