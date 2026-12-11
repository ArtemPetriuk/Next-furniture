"use server";

import prisma from "@prisma/prisma-client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdmin, NO_ACCESS } from "@/lib/is-admin";

// Дані приходять з браузера, тож перевіряємо їх тут, а не лише у формі
const productSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  // Лише свої файли з /public або https-посилання
  imageUrl: z
    .string()
    .trim()
    .refine((url) => /^\/(?!\/)/.test(url) || /^https:\/\//.test(url)),
  categoryId: z.number().int().positive(),
  additionallyIds: z.array(z.number().int().positive()).max(50),
  variants: z
    .array(
      z.object({
        options: z.string().trim().max(200),
        price: z.number().int().positive(),
        stock: z.number().int().min(0),
      }),
    )
    .min(1)
    .max(50),
});

type CreateProductData = z.infer<typeof productSchema>;

export async function createProduct(input: CreateProductData) {
  if (!(await isAdmin())) return { success: false, error: NO_ACCESS };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        "Sprawdź dane: nazwa, zdjęcie (/images/... lub https://), cena > 0 i stan ≥ 0.",
    };
  }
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
              stock: variant.stock,
              options: variant.options, // 👈 Передаємо значення в поле options
            })),
          },
        },

        // ⚠️ ПЕРЕВІР: якщо у тебе в схемі зв'язок називається не ingredients, а additionally, зміни це слово!
        additionally: {
          connect: data.additionallyIds.map((id) => ({ id })),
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
