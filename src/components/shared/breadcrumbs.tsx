import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Crumb = {
  name: string;
  /** Без href — поточна сторінка (останній пункт) */
  href?: string;
};

interface Props {
  items: Crumb[];
  className?: string;
}

export const Breadcrumbs: React.FC<Props> = ({ items, className }) => {
  return (
    <nav aria-label="Ścieżka nawigacji" className={className}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm text-gray-500">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li
              key={item.href ?? item.name}
              className={cn("flex items-center gap-1.5", isLast && "min-w-0")}
            >
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="whitespace-nowrap rounded transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {item.name}
                </Link>
              ) : (
                <span
                  aria-current="page"
                  className="truncate font-semibold text-gray-800"
                >
                  {item.name}
                </span>
              )}
              {!isLast && (
                <ChevronRight
                  size={14}
                  className="shrink-0 text-gray-300"
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
