import { Container } from "@/components/shared/container";
import { Title } from "@/components/shared/title";
import { TopBar } from "@/components/shared/top-bar";
import { Filters } from "@/components/shared/filters";
import { MobileCatalogBar } from "@/components/shared/mobile-filters";
import { ProductsGroupList } from "@/components/shared/product-group-list";
import { Suspense } from "react";
import { findFurniture, GetSearchParams } from "@/lib/find-furniture";
import { getServerSession } from "next-auth/next";
import prisma from "@prisma/prisma-client";
import type { Metadata } from "next";
import { pageHref } from "@/lib/pagination";
import Link from "next/link";
import { sortCategories } from "@/lib/category-order";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Фільтри в URL (?priceFrom=…) дають безліч копій головної — канонічна одна
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home({
  searchParams,
}: {
  searchParams: GetSearchParams;
}) {
  const [filteredCategories, furnitureTypes] = await Promise.all([
    findFurniture(searchParams),
    // Усі типи меблів для кнопок фільтра, навіть якщо зараз вони порожні
    prisma.category
      .findMany({ select: { id: true, name: true } })
      .then(sortCategories),
  ]);
  const query = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  // Улюблені товари користувача, щоб картки одразу показали заповнене серце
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

  return (
    <>
      <Container className="mt-10">
        <Title
          text={query ? `Wyniki dla „${query}”` : "Wszystkie meble"}
          size="lg"
          className="break-words font-extrabold"
        />
      </Container>

      {/* На телефоні замість неї — рядок фільтрів нижче */}
      <TopBar categories={filteredCategories} className="hidden lg:block" />

      <Container className="mt-6 pb-14 lg:mt-10">
        {/* Телефон і планшет: кнопка фільтрів і типи меблів; при прокрутці
            цей рядок їде в закріплену панель зверху */}
        <Suspense>
          <MobileCatalogBar categories={furnitureTypes} className="mb-8" />
        </Suspense>

        <div className="flex gap-10 xl:gap-[80px]">
          {/* Ліва частина - Фільтри (від lg) */}
          <div className="sticky top-14 hidden h-fit w-[250px] flex-shrink-0 lg:block">
            <Suspense>
              <Filters categories={furnitureTypes} />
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
                  favoriteIds={favoriteProductIds}
                />
              ))}

              {filteredCategories.length === 0 && (
                <div className="mt-20 flex flex-col items-center gap-4 text-center text-lg text-gray-500">
                  Nie znaleziono produktów spełniających kryteria
                  <Link
                    href="/"
                    scroll={false}
                    className="rounded-2xl bg-primary/10 px-5 py-2.5 text-base font-bold text-primary transition-colors hover:bg-primary/15"
                  >
                    Wyczyść filtry
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
