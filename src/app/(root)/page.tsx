import { Container } from "@/components/shared/container";
import { Title } from "@/components/shared/title";
import { TopBar } from "@/components/shared/top-bar";
import { Filters } from "@/components/shared/filters";
import { MobileCatalogBar } from "@/components/shared/mobile-filters";
import { CatalogScrollAnchor } from "@/components/shared/catalog-scroll-anchor";
import { ProductsGroupList } from "@/components/shared/product-group-list";
import { Suspense } from "react";
import { findFurniture, GetSearchParams } from "@/lib/find-furniture";
import { getServerSession } from "next-auth/next";
import prisma from "@prisma/prisma-client";
import type { Metadata } from "next";
import { pageHref } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { sortCategories } from "@/lib/category-order";
import { HomeHero, type HeroProduct } from "@/components/shared/home-hero";
import { StoreBenefits } from "@/components/shared/store-benefits";
import { minPrice } from "@/lib/product-price";
import { AssistantBanner, PhotoBanner } from "@/components/shared/home-banners";
import { TopRatedProducts } from "@/components/shared/top-rated-products";
import { findTopRatedProducts, type TopRatedProduct } from "@/lib/top-rated";
import React from "react";

// Диван, який стоїть на фото банера (public/images/milano-detal.webp)
const HERO_PRODUCT_NAME = "Kanapa Milano";

async function findHeroProduct(): Promise<HeroProduct | null> {
  const product = await prisma.product.findFirst({
    where: { name: HERO_PRODUCT_NAME },
    select: { id: true, name: true, items: { select: { price: true } } },
  });
  if (!product || product.items.length === 0) return null;
  return {
    id: product.id,
    name: product.name,
    priceFrom: minPrice(product.items),
  };
}

const TOP_RATED_LIMIT = 6;

/**
 * Що показати між секціями каталогу на «чистій» головній: ключ — id
 * категорії, ПІСЛЯ якої стоїть вставка. Фото-банери ведуть у наступну секцію.
 */
function catalogInsert(
  afterCategoryId: number,
  topRated: TopRatedProduct[],
  favoriteIds: number[],
): React.ReactNode {
  switch (afterCategoryId) {
    case 1: // Sofy
      return <TopRatedProducts products={topRated} favoriteIds={favoriteIds} />;
    case 3: // Szafy → Łóżka
      return (
        <PhotoBanner
          eyebrow="Sypialnia"
          title="Sypialnia, w której chce się zostać dłużej"
          text="Łóżka kontynentalne, małżeńskie, z pojemnikiem i piętrowe: w kilku rozmiarach i kolorach."
          href="/category/4"
          cta="Zobacz łóżka"
          image="/images/banner-sypialnia.webp"
          imageAlt="Jasna sypialnia o poranku z tapicerowanym łóżkiem i lnianą pościelą"
        />
      );
    case 9: // Fotele
      return <AssistantBanner />;
    case 6: // Półki → Meble ogrodowe
      return (
        <PhotoBanner
          reverse
          eyebrow="Ogród i taras"
          title="Letnie wieczory zaczynają się na tarasie"
          text="Zestawy, leżaki, ławki i skrzynie na poduszki: wszystko, czego potrzeba w ogrodzie i na balkonie."
          href="/category/7"
          cta="Zobacz meble ogrodowe"
          image="/images/banner-taras.webp"
          imageAlt="Rattanowa sofa i fotele na drewnianym tarasie o zachodzie słońca"
        />
      );
    default:
      return null;
  }
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Фільтри в URL (?priceFrom=…) дають безліч копій головної — канонічна одна
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home({
  searchParams,
}: {
  searchParams: GetSearchParams;
}) {
  // Банер лише на «чистій» головній: з пошуком чи фільтрами одразу результати
  const showHero = Object.keys(searchParams).length === 0;

  const [filteredCategories, furnitureTypes, heroProduct, topRated] =
    await Promise.all([
      findFurniture(searchParams),
      // Усі типи меблів для кнопок фільтра, навіть якщо зараз вони порожні
      prisma.category
        .findMany({ select: { id: true, name: true } })
        .then(sortCategories),
      showHero ? findHeroProduct().catch(() => null) : null,
      // Добірка — частина вітрини, тож лише разом із банером
      showHero ? findTopRatedProducts(TOP_RATED_LIMIT).catch(() => []) : [],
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
      {showHero && (
        <Container className="mt-6 lg:mt-8">
          <HomeHero product={heroProduct} />
          <StoreBenefits className="mt-4" />
        </Container>
      )}

      {/* Сюди веде кнопка «Przeglądaj meble» з банера */}
      <Container className="mt-10 lg:mt-14">
        {/* На телефоні відступ більший: зверху закріплена панель */}
        <div id="katalog" className="scroll-mt-32 lg:scroll-mt-6" />
        <Title
          text={query ? `Wyniki dla „${query}”` : "Wszystkie meble"}
          size="lg"
          as={showHero ? "h2" : "h1"}
          className={cn(
            "break-words font-extrabold",
            // На телефоні каталог одразу починається з першої секції
            showHero && "hidden lg:block",
          )}
        />
      </Container>

      {/* На телефоні замість неї — рядок фільтрів нижче */}
      <TopBar
        categories={furnitureTypes}
        availableIds={filteredCategories.map(({ id }) => id)}
        className="hidden lg:block"
      />

      <Container className="mt-6 pb-14 lg:mt-10">
        {/* Телефон і планшет: кнопка фільтрів і категорії в закріпленій панелі
            зверху. Над товарами рядок стоїть лише в результатах пошуку чи
            фільтрів: там сторінка може бути закоротка, щоб панель з'явилась */}
        <Suspense>
          <MobileCatalogBar
            categories={furnitureTypes}
            sections={filteredCategories.map(({ id, name }) => ({ id, name }))}
            inline={!showHero}
          />
        </Suspense>

        {/* Десктоп: після зміни фільтра — одразу до початку списку */}
        <Suspense>
          <CatalogScrollAnchor />
        </Suspense>

        {/* Не нижча за екран: короткий результат не кидає сторінку у футер */}
        <div className="flex gap-10 lg:min-h-[calc(100vh-120px)] xl:gap-[80px]">
          {/* Ліва частина - Фільтри (від lg) */}
          {/* Панель вища за екран, тож прокручується сама; стоїть нижче
              закріпленої верхньої панелі (~100px), а не під нею */}
          <div className="sticky top-[120px] -ml-2 hidden max-h-[calc(100vh-140px)] w-[266px] flex-shrink-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2 pb-4 scrollbar scrollbar-shorter lg:block">
            <Suspense>
              <Filters categories={furnitureTypes} />
            </Suspense>
          </div>

          {/* Права частина - Список товарів */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-16">
              {filteredCategories.map((category) => (
                <React.Fragment key={category.id}>
                  <ProductsGroupList
                    title={category.name}
                    categoryId={category.id}
                    items={category.products}
                    totalCount={category.totalProducts}
                    allHref={pageHref(`/category/${category.id}`, 1, {
                      sortBy: searchParams.sortBy,
                    })}
                    favoriteIds={favoriteProductIds}
                  />
                  {showHero &&
                    catalogInsert(category.id, topRated, favoriteProductIds)}
                </React.Fragment>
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
