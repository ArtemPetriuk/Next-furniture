import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { pageHref, pageTokens } from "@/lib/pagination";

interface Props {
  pathname: string;
  currentPage: number;
  totalPages: number;
  /** Інші параметри URL, що мають зберегтися (напр. sortBy) */
  params?: Record<string, string | undefined>;
  className?: string;
}

const cell =
  "flex h-11 min-w-11 items-center justify-center rounded-xl px-3 text-sm font-bold transition-colors";

/**
 * Номери сторінок звичайними посиланнями: працює без JS,
 * і пошуковик бачить кожну сторінку каталогу.
 */
export const Pagination: React.FC<Props> = ({
  pathname,
  currentPage,
  totalPages,
  params = {},
  className,
}) => {
  if (totalPages <= 1) return null;

  const href = (page: number) => pageHref(pathname, page, params);
  const arrow = (page: number, label: string, icon: React.ReactNode) =>
    page < 1 || page > totalPages ? (
      <span
        aria-hidden
        className={cn(cell, "cursor-not-allowed text-gray-300")}
      >
        {icon}
      </span>
    ) : (
      <Link
        href={href(page)}
        aria-label={label}
        className={cn(cell, "text-gray-700 hover:bg-violet-50 hover:text-primary")}
      >
        {icon}
      </Link>
    );

  return (
    <nav aria-label="Paginacja" className={cn("flex justify-center", className)}>
      <ul className="flex items-center gap-1 rounded-2xl border border-gray-100 bg-white p-1.5 shadow-sm">
        <li>{arrow(currentPage - 1, "Poprzednia strona", <ChevronLeft size={18} />)}</li>

        {pageTokens(currentPage, totalPages).map((token, i) => (
          <li key={token === "ellipsis" ? `gap-${i}` : token}>
            {token === "ellipsis" ? (
              <span className={cn(cell, "px-1 text-gray-400")}>…</span>
            ) : token === currentPage ? (
              <span
                aria-current="page"
                className={cn(cell, "bg-primary text-white shadow-md shadow-primary/25")}
              >
                {token}
              </span>
            ) : (
              <Link
                href={href(token)}
                aria-label={`Strona ${token}`}
                className={cn(cell, "text-gray-700 hover:bg-violet-50 hover:text-primary")}
              >
                {token}
              </Link>
            )}
          </li>
        ))}

        <li>{arrow(currentPage + 1, "Następna strona", <ChevronRight size={18} />)}</li>
      </ul>
    </nav>
  );
};
