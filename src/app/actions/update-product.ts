"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";
import {
  PRODUCT_FORM_ERROR,
  productSchema,
  type ProductFormData,
} from "@/lib/product-schema";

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
      select: { items: { select: { id: true } } },
    });
    if (!product) return { success: false, error: "Produkt nie istnieje." };

    const existingIds = new Set(product.items.map((i) => i.id));
    const keptVariants = data.variants.filter((v) => v.id !== undefined);
    // Чужий id означав би редагування варіанта іншого товару
    if (keptVariants.some((v) => !existingIds.has(v.id!))) {
      return {
        success: false,
        error: "Lista wariantów jest nieaktualna. Odśwież stronę.",
      };
    }
    const keptIds = new Set(keptVariants.map((v) => v.id!));
    const removedIds = Array.from(existingIds).filter((id) => !keptIds.has(id));

    await prisma.$transaction([
      // Видалений варіант більше не можна купити, тож прибираємо його й
      // з кошиків; сума кошика перерахується при наступному завантаженні
      prisma.cartItem.deleteMany({
        where: { productItemId: { in: removedIds } },
      }),
      prisma.productItem.deleteMany({ where: { id: { in: removedIds } } }),
      ...keptVariants.map((v) =>
        prisma.productItem.update({
          where: { id: v.id },
          data: {
            options: v.options,
            price: v.price,
            ...(v.stock !== undefined && { stock: v.stock }),
          },
        }),
      ),
      prisma.product.update({
        where: { id: productId },
        data: {
          name: data.name,
          description: data.description,
          imageUrl: data.imageUrl,
          categoryId: data.categoryId,
          additionally: {
            set: data.additionallyIds.map((id) => ({ id })),
          },
          items: {
            createMany: {
              data: newVariants.map((v) => ({
                options: v.options,
                price: v.price,
                stock: v.stock!,
              })),
            },
          },
        },
      }),
    ]);

    // Товар видно на головній, у категоріях, на своїй сторінці й у мапі сайту
    revalidatePath("/", "layout");

    return { success: true };
  } catch (error) {
    console.error("❌ [UPDATE_PRODUCT_ERROR]", error);
    return { success: false, error: "Nie udało się zapisać zmian." };
  }
}
