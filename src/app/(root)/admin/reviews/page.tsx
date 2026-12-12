import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  CalendarDays,
  MessageSquareText,
  SearchX,
  Star,
  ThumbsDown,
} from "lucide-react";
import prisma from "@prisma/prisma-client";
import { cn } from "@/lib/utils";
import { AdminSearch } from "@/components/shared/admin/admin-search";
import { DeleteReviewButton } from "@/components/shared/admin/delete-review-button";
import {
  AdminPageHeader,
  EmptyState,
  FilterTabs,
  StatTile,
  Thumb,
} from "@/components/shared/admin/admin-ui";
import { pluralizeReviews } from "@/lib/order-summary";

export const dynamic = "force-dynamic";

export const metadata = { title: "Opinie" };

type RatingFilter = "all" | "negative" | "neutral" | "positive";

const RATING_FILTERS: Record<
  Exclude<RatingFilter, "all">,
  { label: string; ratings: number[]; dot: string }
> = {
  negative: { label: "Negatywne (1–2)", ratings: [1, 2], dot: "bg-red-500" },
  neutral: { label: "Neutralne (3)", ratings: [3], dot: "bg-amber-500" },
  positive: { label: "Pozytywne (4–5)", ratings: [4, 5], dot: "bg-green-500" },
};

const parseRatingFilter = (value: unknown): RatingFilter =>
  value === "negative" || value === "neutral" || value === "positive"
    ? value
    : "all";

const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Пошук за товаром, автором (ім'я чи e-mail) або текстом відгуку. */
function searchWhere(query: string): Prisma.ReviewWhereInput {
  if (!query) return {};
  const contains = { contains: query, mode: "insensitive" as const };
  return {
    OR: [
      { text: contains },
      { product: { name: contains } },
      { user: { fullName: contains } },
      { user: { email: contains } },
    ],
  };
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: { query?: string; rating?: string };
}) {
  const query = (searchParams.query ?? "").trim();
  const filter = parseRatingFilter(searchParams.rating);
  const bySearch = searchWhere(query);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [reviews, grouped, overall, lastMonth, negativeTotal] =
    await Promise.all([
      prisma.review.findMany({
        where: {
          ...bySearch,
          ...(filter !== "all" && {
            rating: { in: RATING_FILTERS[filter].ratings },
          }),
        },
        select: {
          id: true,
          text: true,
          rating: true,
          createdAt: true,
          user: { select: { fullName: true, email: true } },
          product: { select: { id: true, name: true, imageUrl: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      // Лічильники вкладок враховують пошук, але не сам фільтр оцінки
      prisma.review.groupBy({
        by: ["rating"],
        where: bySearch,
        _count: { _all: true },
      }),
      // Плитки — по всіх відгуках, без пошуку
      prisma.review.aggregate({
        _avg: { rating: true },
        _count: { _all: true },
      }),
      prisma.review.count({ where: { createdAt: { gte: monthAgo } } }),
      prisma.review.count({ where: { rating: { lte: 2 } } }),
    ]);

  const countFor = (ratings: number[]) =>
    grouped
      .filter((g) => ratings.includes(g.rating))
      .reduce((sum, g) => sum + g._count._all, 0);
  const total = countFor([1, 2, 3, 4, 5]);

  const tabHref = (value: RatingFilter) => {
    const params = new URLSearchParams();
    if (query) params.set("query", query);
    if (value !== "all") params.set("rating", value);
    const qs = params.toString();
    return qs ? `/admin/reviews?${qs}` : "/admin/reviews";
  };

  const average = overall._avg.rating;

  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-md sm:p-8">
      <AdminPageHeader
        icon={MessageSquareText}
        title="Opinie"
        description="Moderacja opinii klientów. Usunięta opinia znika ze strony produktu."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Wszystkie opinie"
          icon={MessageSquareText}
          value={String(overall._count._all)}
        />
        <StatTile
          label="Średnia ocena"
          icon={Star}
          value={average === null ? "—" : average.toFixed(1).replace(".", ",")}
          note="W skali 1–5"
        />
        <StatTile
          label="Negatywne"
          icon={ThumbsDown}
          tone={negativeTotal > 0 ? "warning" : "default"}
          value={String(negativeTotal)}
          note="Ocena 1–2: warto sprawdzić"
        />
        <StatTile
          label="Ostatnie 30 dni"
          icon={CalendarDays}
          value={String(lastMonth)}
        />
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Filtr oceny"
          items={[
            {
              href: tabHref("all"),
              label: "Wszystkie",
              count: total,
              active: filter === "all",
            },
            ...(
              Object.keys(RATING_FILTERS) as (keyof typeof RATING_FILTERS)[]
            ).map((key) => ({
              href: tabHref(key),
              label: RATING_FILTERS[key].label,
              count: countFor(RATING_FILTERS[key].ratings),
              active: filter === key,
              dot: RATING_FILTERS[key].dot,
            })),
          ]}
        />
        <AdminSearch
          defaultValue={query}
          placeholder="Szukaj: produkt, autor, treść"
        />
      </div>

      {reviews.length === 0 ? (
        query || filter !== "all" ? (
          <EmptyState icon={SearchX} title="Brak pasujących opinii">
            Zmień filtr lub frazę wyszukiwania.{" "}
            <Link
              href="/admin/reviews"
              className="font-medium text-violet-700 hover:text-violet-800"
            >
              Pokaż wszystkie
            </Link>
          </EmptyState>
        ) : (
          <EmptyState icon={MessageSquareText} title="Brak opinii">
            Kiedy klient oceni kupiony produkt, opinia pojawi się tutaj.
          </EmptyState>
        )
      ) : (
        <>
          {(query || filter !== "all") && (
            <p className="mb-3 text-sm text-gray-500">
              Znaleziono {pluralizeReviews(reviews.length)}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {reviews.map((review) => {
              const author = review.user.fullName || "Klient";
              return (
                <li
                  key={review.id}
                  className={cn(
                    "rounded-2xl border p-4",
                    review.rating <= 2
                      ? "border-red-100 bg-red-50/30"
                      : "border-gray-100",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/product/${review.product.id}`}
                      target="_blank"
                      className="shrink-0"
                      tabIndex={-1}
                      aria-hidden
                    >
                      <Thumb src={review.product.imageUrl} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Link
                          href={`/product/${review.product.id}`}
                          target="_blank"
                          className="truncate font-semibold text-gray-900 hover:text-violet-700"
                        >
                          {review.product.name}
                        </Link>
                        <Stars rating={review.rating} />
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                        <span className="font-medium text-gray-700">
                          {author}
                        </span>
                        <span className="truncate">{review.user.email}</span>
                        <span aria-hidden>·</span>
                        <time dateTime={review.createdAt.toISOString()}>
                          {dateFormat.format(review.createdAt)}
                        </time>
                      </div>
                    </div>
                    <DeleteReviewButton id={review.id} author={author} />
                  </div>
                  <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-gray-700 sm:pl-[3.75rem]">
                    {review.text}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`Ocena ${rating} na 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          aria-hidden
          className={
            n <= rating ? "fill-amber-400 text-amber-400" : "text-gray-300"
          }
        />
      ))}
    </span>
  );
}
