import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";

// Повторює сітку категорії: заголовок + картки товарів
export default function CategoryLoading() {
  return (
    <Container className="mt-10 pb-10">
      <div role="status" aria-label="Ładowanie kategorii">
        <Skeleton className="mb-8 h-10 w-56 bg-gray-200/70" />
        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:gap-8 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <Skeleton className="h-[260px] w-full rounded-2xl bg-gray-100" />
              <Skeleton className="mt-4 h-6 w-3/4 bg-gray-100" />
              <Skeleton className="mt-2 h-4 w-full bg-gray-100" />
              <div className="mt-5 flex items-center justify-between">
                <Skeleton className="h-7 w-20 bg-gray-100" />
                <Skeleton className="h-10 w-24 rounded-xl bg-violet-50" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Container>
  );
}
