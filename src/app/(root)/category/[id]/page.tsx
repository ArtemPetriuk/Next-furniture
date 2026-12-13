import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth/next";
import prisma from "@prisma/prisma-client";
import { Container } from "@/components/shared/container";
import { Title } from "@/components/shared/title";
import { ProductCard } from "@/components/shared/product-card";
import { Pagination } from "@/components/shared/pagination";
import { SortPopup } from "@/components/shared/sort-popup";
import { parseRouteId } from "@/lib/parse-route-id";
import { CATEGORY_PAGE_SIZE, parsePage } from "@/lib/pagination";
import { getCategoryPage } from "@/lib/category-page";
import { pluralizeProducts } from "@/lib/order-summary";
import { getCategoryMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface Props {
  params: { id: string };
  searchParams: { sortBy?: string; page?: string | string[] };
}

export const generateMetadata = ({ params, searchParams }: Props) =>
  getCategoryMetadata(params.id, parsePage(searchParams.page) ?? 1);

export default async function CategoryPage({ params, searchParams }: Props) {
  const categoryId = parseRouteId(params.id);
  const page = parsePage(searchParams.page);
  if (categoryId === null || page === null) notFound();

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true, name: true },
  });
  if (!category) notFound();

  const { sortBy } = searchParams;
  const { products, totalItems, totalPages } = await getCategoryPage(
    category.id,
    page,
    sortBy,
  );

  // Сторінки за межами каталогу не існує (як і в справжніх магазинах — 404)
  if (page > totalPages) notFound();

  // Сердечка лише для товарів цієї сторінки
  const session = await getServerSession();
  const favoriteIds = new Set<number>();
  if (session?.user?.email && products.length > 0) {
    const favorites = await prisma.favorite.findMany({
      where: {
        user: { email: String(session.user.email).trim().toLowerCase() },
        productId: { in: products.map((p) => p.id) },
      },
      select: { productId: true },
    });
    favorites.forEach((f) => favoriteIds.add(f.productId));
  }

  const firstShown = (page - 1) * CATEGORY_PAGE_SIZE + 1;
  const lastShown = firstShown + products.length - 1;

  return (
    <Container className="mt-10 pb-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Title
            text={category.name}
            size="lg"
            as="h1"
            className="font-extrabold"
          />
          <p className="mt-1 text-sm font-medium text-gray-600">
            {totalPages > 1
              ? `${firstShown}–${lastShown} z ${pluralizeProducts(totalItems)}`
              : pluralizeProducts(totalItems)}
          </p>
        </div>
        <Suspense>
          <SortPopup />
        </Suspense>
      </div>

      {products.length === 0 ? (
        <p className="py-20 text-center text-lg text-gray-500">
          W tej kategorii nie ma jeszcze produktów.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:gap-8 xl:grid-cols-4">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              // Перший ряд на телефоні: його фото — найбільший елемент екрана
              priority={index < 2}
              // Картки стоять одразу під h1 сторінки
              titleAs="h2"
              id={product.id}
              name={product.name}
              imageUrl={product.imageUrl}
              price={product.price}
              description={product.description ?? undefined}
              isFavorite={favoriteIds.has(product.id)}
            />
          ))}
        </div>
      )}

      <Pagination
        className="mt-12"
        pathname={`/category/${category.id}`}
        currentPage={page}
        totalPages={totalPages}
        params={{ sortBy }}
      />
    </Container>
  );
}
