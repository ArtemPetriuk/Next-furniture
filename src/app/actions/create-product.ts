"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";
import {
  PRODUCT_FORM_ERROR,
  productSchema,
  type ProductFormData,
} from "@/lib/product-schema";

export async function createProduct(input: ProductFormData) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };

  // Дані приходять з браузера, тож перевіряємо їх тут, а не лише у формі
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: PRODUCT_FORM_ERROR };
  const data = parsed.data;

  try {
    const newProduct = await prisma.product.create({
      data: {
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        categoryId: data.categoryId,
        items: {
          createMany: {
            data: data.variants.map((variant) => ({
              price: variant.price,
              stock: variant.stock ?? 0,
              options: variant.options,
            })),
          },
        },
        additionally: {
          connect: data.additionallyIds.map((id) => ({ id })),
        },
        filterOptions: {
          connect: data.filterOptionIds.map((id) => ({ id })),
        },
        colors: {
          create: data.colors.map(({ name, hex }) => ({ name, hex })),
        },
      },
    });

    revalidatePath("/");

    return { success: true, productId: newProduct.id };
  } catch (error) {
    console.error("❌ [CREATE_PRODUCT_ERROR]", error);
    return { success: false, error: "Nie udało się stworzyć produktu." };
  }
}
