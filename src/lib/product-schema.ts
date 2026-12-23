import { z } from "zod";

/**
 * Спільні правила для форми товару (створення й редагування).
 * Окремий файл, бо з "use server"-модуля можна експортувати лише async-функції.
 */

// Лише свої файли з /public або https-посилання
export const isValidImageUrl = (url: string) =>
  /^\/(?!\/)/.test(url) || /^https:\/\//.test(url);

const variantSchema = z.object({
  // Є в наявного варіанта, якого редагують; немає в нового
  id: z.number().int().positive().optional(),
  options: z.string().trim().max(200),
  price: z.number().int().positive(),
  // При редагуванні форма не надсилає незмінений stock, щоб не затерти
  // продаж, який міг статися, поки форма була відкрита
  stock: z.number().int().min(0).optional(),
});

const colorSchema = z.object({
  // Є в наявного кольору товару; немає в нового
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(60),
  hex: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export const productSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  imageUrl: z.string().trim().refine(isValidImageUrl),
  categoryId: z.number().int().positive(),
  additionallyIds: z.array(z.number().int().positive()).max(50),
  // Приміщення й зони, за якими товар знаходять фільтри каталогу
  filterOptionIds: z.array(z.number().int().positive()).max(50),
  colors: z.array(colorSchema).max(30),
  variants: z.array(variantSchema).min(1).max(50),
});

export type ProductFormData = z.infer<typeof productSchema>;

export const PRODUCT_FORM_ERROR =
  "Sprawdź dane: nazwa, zdjęcie (/images/... lub https://), cena > 0, stan ≥ 0 i nazwa każdego koloru.";
