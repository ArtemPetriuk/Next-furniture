import { Container } from "@/components/shared/container";
import { Title } from "@/components/shared/title";
import { TopBar } from "@/components/shared/top-bar";
import { Filters } from "@/components/shared/filters";
import { MobileFilters } from "@/components/shared/mobile-filters";
import { ProductsGroupList } from "@/components/shared/product-group-list";
import { Suspense } from "react";
import { findFurniture, GetSearchParams } from "@/lib/find-furniture";
// 👇 1. Додаємо імпорти для бази та сесії
import { getServerSession } from "next-auth/next";
import prisma from "@prisma/prisma-client";
import type { Metadata } from "next";
import { pageHref } from "@/lib/pagination";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Фільтри в URL (?priceFrom=…) дають безліч копій головної — канонічна одна
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home({
  searchParams,
}: {
  searchParams: GetSearchParams;
}) {
  const filteredCategories = await findFurniture(searchParams);

  // 👇 2. ЛОГІКА ДЛЯ УЛЮБЛЕНИХ ТОВАРІВ
  const session = await getServerSession();
  // Використовуємо масив замість Set, бо масиви краще передаються в інші компоненти у Next.js
  let favoriteProductIds: number[] = [];

  if (session?.user?.email) {
    const safeEmail = String(session.user.email).trim().toLowerCase();

    const userFavorites = await prisma.favorite.findMany({
      where: { user: { email: safeEmail } },
      select: { productId: true },
    });

    favoriteProductIds = userFavorites.map((fav) => fav.productId);
  }
  // 👆 КІНЕЦЬ НОВОЇ ЛОГІКИ

  return (
    <>
      <Container className="mt-10">
        <Title text="Wszystkie meble" size="lg" className="font-extrabold" />
      </Container>

      <TopBar categories={filteredCategories} />

      <Container className="mt-10 pb-14">
        {/* Телефон і планшет: фільтри в шторці за кнопкою */}
        <MobileFilters className="mb-8 lg:hidden" />

        <div className="flex gap-10 xl:gap-[80px]">
          {/* Ліва частина - Фільтри (від lg) */}
          <div className="sticky top-14 hidden h-fit w-[250px] flex-shrink-0 lg:block">
            <Suspense>
              <Filters />
            </Suspense>
          </div>

          {/* Права частина - Список товарів */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-16">
              {filteredCategories.map((category) => (
                <ProductsGroupList
                  key={category.id}
                  title={category.name}
                  categoryId={category.id}
                  items={category.products}
                  totalCount={category.totalProducts}
                  allHref={pageHref(`/category/${category.id}`, 1, {
                    sortBy: searchParams.sortBy,
                  })}
                  // 👇 3. ПЕРЕДАЄМО МАСИВ З ID УЛЮБЛЕНИХ ТОВАРІВ
                  favoriteIds={favoriteProductIds}
                />
              ))}

              {filteredCategories.length === 0 && (
                <div className="mt-20 text-center text-lg text-gray-500">
                  Nie znaleziono produktów spełniających kryteria
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
