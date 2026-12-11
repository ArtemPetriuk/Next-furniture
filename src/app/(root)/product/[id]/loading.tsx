import { Container } from "@/components/shared/container";
import { Skeleton } from "@/components/ui/skeleton";

// Повторює сітку сторінки товару: фото + форма зліва, відгуки справа
export default function ProductLoading() {
  return (
    <Container className="mb-20 mt-6 max-w-[1440px]">
      <div
        role="status"
        aria-label="Ładowanie produktu"
        className="flex w-full flex-col items-start gap-8 xl:flex-row"
      >
        <div className="flex min-h-[500px] w-full flex-1 flex-col overflow-hidden rounded-[30px] bg-white shadow-lg lg:flex-row">
          <div className="p-6 lg:w-[45%]">
            <Skeleton className="aspect-[3/4] w-full rounded-[24px] bg-gray-100" />
          </div>

          <div className="flex flex-1 flex-col gap-6 p-8">
            <div className="space-y-3">
              <Skeleton className="h-8 w-2/3 bg-gray-100" />
              <Skeleton className="h-4 w-1/2 bg-gray-100" />
            </div>

            <div className="space-y-3">
              <Skeleton className="h-4 w-36 bg-gray-100" />
              <Skeleton className="h-14 w-full rounded-xl bg-gray-100" />
              <Skeleton className="h-14 w-full rounded-xl bg-gray-100" />
            </div>

            <div className="flex gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-10 rounded-full bg-gray-100" />
              ))}
            </div>

            <Skeleton className="h-40 w-full rounded-xl bg-gray-100" />
            <Skeleton className="mt-auto h-14 w-full rounded-2xl bg-violet-100" />
          </div>
        </div>

        <div className="h-fit w-full flex-shrink-0 space-y-4 rounded-[30px] bg-white p-8 shadow-lg xl:w-[350px] 2xl:w-[400px]">
          <Skeleton className="h-7 w-24 bg-gray-100" />
          <Skeleton className="h-4 w-full bg-gray-100" />
          <Skeleton className="h-4 w-4/5 bg-gray-100" />
        </div>
      </div>
    </Container>
  );
}
