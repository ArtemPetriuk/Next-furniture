"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";
import {
  PRODUCT_FORM_ERROR,
  productSchema,
  type ProductFormData,
} from "@/lib/product-schema";
import { ownsEveryId, productUpdateSteps } from "@/lib/product-update";

export async function updateProduct(productId: number, input: ProductFormData) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };

  const parsed = productSchema.safeParse(input);
  if (!Number.isInteger(productId) || !parsed.success) {
    return { success: false, error: PRODUCT_FORM_ERROR };
  }
  const data = parsed.data;

  const newVariants = data.variants.filter((v) => v.id === undefined);
  if (newVariants.some((v) => v.stock === undefined)) {
    return { success: false, error: PRODUCT_FORM_ERROR };
  }

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        items: { select: { id: true } },
        colors: { select: { id: true, name: true, hex: true } },
      },
    });
    if (!product) return { success: false, error: "Produkt nie istnieje." };

    // Чужий id означав би редагування варіанта чи кольору іншого товару
    if (!ownsEveryId(product.items, data.variants)) {
      return {
        success: false,
        error: "Lista wariantów jest nieaktualna. Odśwież stronę.",
      };
    }
    if (!ownsEveryId(product.colors, data.colors)) {
      return {
        success: false,
        error: "Lista kolorów jest nieaktualna. Odśwież stronę.",
      };
    }

    await prisma.$transaction(productUpdateSteps(prisma, product, data));

    // Товар видно на головній, у категоріях, на своїй сторінці й у мапі сайту
    revalidatePath("/", "layout");

    return { success: true };
  } catch (error) {
    console.error("❌ [UPDATE_PRODUCT_ERROR]", error);
    return { success: false, error: "Nie udało się zapisać zmian." };
  }
}
