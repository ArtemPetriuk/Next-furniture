import type { MetadataRoute } from "next";
import prisma from "@prisma/prisma-client";
import { absoluteUrl } from "@/lib/seo";
import { HELP_PAGES } from "@/lib/help-pages";

// Перебудовується раз на годину: новий товар з'явиться без нового деплою
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([
    // Порожня категорія — порожня сторінка, її в пошук не віддаємо
    prisma.category.findMany({
      where: { products: { some: {} } },
      select: { id: true, updatedAt: true },
      orderBy: { id: "asc" },
    }),
    prisma.product.findMany({
      select: { id: true, updatedAt: true },
      orderBy: { id: "asc" },
    }),
  ]);

  const lastProductUpdate = products.reduce<Date | undefined>(
    (latest, p) => (!latest || p.updatedAt > latest ? p.updatedAt : latest),
    undefined,
  );

  return [
    {
      url: absoluteUrl("/"),
      lastModified: lastProductUpdate,
      changeFrequency: "daily",
      priority: 1,
    },
    ...categories.map((c) => ({
      url: absoluteUrl(`/category/${c.id}`),
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: absoluteUrl(`/product/${p.id}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...HELP_PAGES.map((page) => ({
      url: absoluteUrl(page.href),
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
    {
      url: absoluteUrl("/regulamin"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: absoluteUrl("/polityka-prywatnosci"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];
}
