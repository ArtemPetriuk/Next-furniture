import { Container } from "@/components/shared/container";
import { parseRouteId } from "@/lib/parse-route-id";
import { notFound } from "next/navigation";
import prisma from "../../../../../prisma/prisma-client";
import { ProductFormClient } from "./product-form-client";
import { getServerSession } from "next-auth/next";
import { ReviewForm } from "@/components/shared/reviews/review-form";
import { StarRating } from "@/components/shared/reviews/star-rating";
import { authOptions } from "../../../../lib/auth-options";
import { ReviewList } from "@/components/shared/reviews/review-list";
import { purchasersOf } from "@/lib/has-purchased-product";
import {
  breadcrumbJsonLd,
  getProductMetadata,
  productJsonLd,
  serializeJsonLd,
} from "@/lib/seo";
import { getSimilarProducts } from "@/lib/similar-products";
import { ProductCard } from "@/components/shared/product-card";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";

export const generateMetadata = ({ params }: { params: { id: string } }) =>
  getProductMetadata(params.id);

export default async function ProductPage({
  params: { id },
}: {
  params: { id: string };
}) {
  const productId = parseRouteId(id);
  if (productId === null) notFound();

  // 1. Отримуємо сесію
  const session = await getServerSession(authOptions); // Або просто getServerSession() якщо немає authOptions

  // 2. Отримуємо EMAIL з сесії (email завжди є)
  const userEmail = session?.user?.email;

  const product = await prisma.product.findFirst({
    where: { id: productId },
    include: {
      category: { select: { id: true, name: true } },
      additionally: true,
      colors: true,
      colorImages: true,
      items: {
        orderBy: {
          price: "asc",
        },
      },
      // Лише потрібні поля: усе, що тут вибрано, потрапляє в HTML сторінки
      reviews: {
        select: {
          id: true,
          text: true,
          rating: true,
          createdAt: true,
          userId: true,
          user: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product) {
    return notFound();
  }

  // 3. Відгук може залишити лише той, хто оплатив замовлення з цим товаром.
  // Юзера шукаємо за email: id у сесії Google-входу може не збігатися з БД.
  let dbUserId: number | null = null;

  if (userEmail) {
    const dbUser = await prisma.user.findFirst({
      where: { email: userEmail },
      select: { id: true },
    });
    dbUserId = dbUser?.id ?? null;
  }

  // Одним запитом: хто з авторів відгуків (і поточний юзер) справді купив товар
  const reviewerIds = product.reviews.map((r) => r.userId);
  const [buyers, similarProducts] = await Promise.all([
    purchasersOf(
      dbUserId === null ? reviewerIds : [...reviewerIds, dbUserId],
      product.id,
    ),
    getSimilarProducts(product),
  ]);

  // Сердечка лише для показаних схожих товарів
  const favoriteIds = new Set<number>();
  if (dbUserId !== null && similarProducts.length > 0) {
    const favorites = await prisma.favorite.findMany({
      where: {
        userId: dbUserId,
        productId: { in: similarProducts.map((p) => p.id) },
      },
      select: { productId: true },
    });
    favorites.forEach((f) => favoriteIds.add(f.productId));
  }
  const hasPurchased = dbUserId !== null && buyers.has(dbUserId);
  const reviews = product.reviews.map(({ userId, ...review }) => ({
    ...review,
    verifiedPurchase: buyers.has(userId),
  }));

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((acc, r) => acc + r.rating, 0) /
        product.reviews.length
      : 0;

  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    {
      name: product.category.name,
      href: `/category/${product.category.id}`,
    },
    { name: product.name, href: `/product/${product.id}` },
  ];

  return (
    <Container className="mb-20 mt-6 max-w-[1488px]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd(product)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd(breadcrumbs)),
        }}
      />
      <Breadcrumbs
        items={breadcrumbs.map(({ name, href }, index) =>
          // Остання сторінка — без посилання
          index === breadcrumbs.length - 1 ? { name } : { name, href },
        )}
        className="mb-5"
      />
      {/* items-start: колонки не розтягуються на висоту одна одної */}
      <div className="flex w-full flex-col items-start gap-8 xl:flex-row">
        {/* Ліворуч: товар */}
        <div className="min-h-[500px] flex-1 overflow-hidden rounded-[30px] bg-white shadow-lg">
          <ProductFormClient product={{ ...product, reviews: undefined }} />
        </div>

        {/* Праворуч: відгуки */}
        <div className="h-fit w-full flex-shrink-0 rounded-[30px] bg-white p-6 shadow-lg sm:p-8 xl:w-[350px] 2xl:w-[400px]">
          <div className="mb-8 flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <h2 className="text-2xl font-bold text-gray-800">Opinie</h2>
            {product.reviews.length > 0 && (
              <div className="flex w-fit items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-1.5">
                <StarRating value={Math.round(avgRating)} disabled />
                <span className="font-bold text-gray-800">
                  {avgRating.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {/* Форма відгуку */}
          {/* Один відгук від покупця на товар */}
          {hasPurchased &&
          !product.reviews.some((review) => review.userId === dbUserId) ? (
            <div className="mb-8">
              <ReviewForm productId={product.id} />
            </div>
          ) : null}

          {product.reviews.length > 0 ? (
            <ReviewList reviews={reviews} />
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-gray-400">
                {hasPurchased
                  ? "Brak opinii. Bądź pierwszy, który oceni ten produkt!"
                  : "Ten produkt nie ma jeszcze opinii."}
              </p>
            </div>
          )}
        </div>
      </div>

      {similarProducts.length > 0 && (
        <section className="mt-14" aria-labelledby="similar-products-title">
          <h2
            id="similar-products-title"
            className="mb-6 text-2xl font-extrabold text-gray-800 sm:text-[26px]"
          >
            Podobne produkty
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:gap-8 xl:grid-cols-4">
            {similarProducts.map((similar) => (
              <ProductCard
                key={similar.id}
                id={similar.id}
                name={similar.name}
                imageUrl={similar.imageUrl}
                price={similar.price}
                description={similar.description ?? undefined}
                isFavorite={favoriteIds.has(similar.id)}
              />
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}
