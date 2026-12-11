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
import { parseOrderItems } from "@/lib/order-summary";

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
      additionally: true,
      colors: true,
      colorImages: true,
      items: {
        orderBy: {
          price: "asc",
        },
      },
      reviews: {
        include: { user: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product) {
    return notFound();
  }

  // 3. Відгук може залишити лише той, хто оплатив замовлення з цим товаром.
  // Юзера шукаємо за email: id у сесії Google-входу може не збігатися з БД.
  let hasPurchased = false;
  let dbUserId: number | null = null;

  if (userEmail) {
    const dbUser = await prisma.user.findFirst({
      where: { email: userEmail },
      select: { id: true },
    });

    if (dbUser) {
      dbUserId = dbUser.id;

      const paidOrders = await prisma.order.findMany({
        where: { userId: dbUser.id, status: "SUCCEEDED" },
        select: { items: true },
      });

      hasPurchased = paidOrders.some((order) =>
        parseOrderItems(order.items).some((item) => {
          const productId =
            item?.productId ??
            item?.productItem?.productId ??
            item?.productItem?.product?.id ??
            item?.product?.id;
          return Number(productId) === product.id;
        }),
      );
    }
  }

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((acc, r) => acc + r.rating, 0) /
        product.reviews.length
      : 0;

  return (
    <Container className="mb-20 mt-6 max-w-[1488px]">
      {/* 👇 ДОДАЛИ items-start ОСЬ ТУТ, ЩОБ БЛОКИ НЕ РОЗТЯГУВАЛИСЯ 👇 */}
      <div className="flex w-full flex-col items-start gap-8 xl:flex-row">
        {/* LЕВО: Товар */}
        <div className="min-h-[500px] flex-1 overflow-hidden rounded-[30px] bg-white shadow-lg">
          <ProductFormClient product={product} />
        </div>

        {/* PRЕВО: Відгуки */}
        {/* Додали h-fit на всякий випадок, хоча items-start вже робить свою роботу */}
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
          {hasPurchased && dbUserId ? (
            <div className="mb-8">
              <ReviewForm productId={product.id} userId={dbUserId} />
            </div>
          ) : null}

          {/* 👇 ТЕПЕР ТУТ ПРОСТО ВИКЛИКАЄМО НАШ НОВИЙ КОМПОНЕНТ 👇 */}
          {product.reviews.length > 0 ? (
            <ReviewList reviews={product.reviews} />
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
    </Container>
  );
}
