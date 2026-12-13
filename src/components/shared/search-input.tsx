"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { ArrowRight, Search } from "lucide-react";
import { useClickAway, useDebounce } from "react-use";
import { Api } from "./services/api-client";
import { Product } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Props {
  className?: string;
  removeScrollListener?: boolean;
  /** Одразу поставити курсор у поле (розгорнутий пошук у панелі) */
  autoFocus?: boolean;
  /** Пошук закрили: клік поза ним, Escape або прокрутка */
  onClose?: () => void;
}

export const SearchInput: React.FC<Props> = ({
  className,
  removeScrollListener = false,
  autoFocus = false,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [products, setProducts] = React.useState<Product[]>([]);
  const router = useRouter();

  const ref = React.useRef(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const close = React.useCallback(() => {
    setFocused(false);
    inputRef.current?.blur();
    onClose?.();
  }, [onClose]);

  useClickAway(ref, () => {
    if (focused || autoFocus) close();
  });

  React.useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  React.useEffect(() => {
    if (removeScrollListener) return;

    window.addEventListener("scroll", close);
    return () => window.removeEventListener("scroll", close);
  }, [removeScrollListener, close]);

  useDebounce(
    async () => {
      // Підказки для порожнього поля — лише коли в нього зайшли. Інакше кожна
      // сторінка при завантаженні тягнула 5 товарів з фото для прихованого списку.
      if (!searchQuery.trim() && !focused) return;
      try {
        const response = await Api.products.search(searchQuery);
        setProducts(response);
      } catch (error) {
        console.error(error);
      }
    },
    250,
    [searchQuery, focused],
  );

  const onClickItem = () => {
    setSearchQuery("");
    setProducts([]);
    close();
  };

  // Усі збіги — у каталозі на головній (?q=), разом з фільтрами
  const trimmedQuery = searchQuery.trim();
  const resultsHref = `/?q=${encodeURIComponent(trimmedQuery)}`;
  const showAllResults = () => {
    if (!trimmedQuery) return;
    router.push(resultsHref);
    onClickItem();
  };

  return (
    <>
      {focused && !removeScrollListener && (
        <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm transition-all duration-200" />
      )}

      <div
        ref={ref}
        className={cn(
          "relative z-40 flex h-11 flex-1 justify-between rounded-2xl transition-all duration-300",
          className,
        )}
      >
        <div className="group relative h-11 w-full">
          {/* Іконка лупи */}
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 transition-colors duration-300 group-focus-within:scale-110 group-focus-within:text-primary group-hover:text-primary"
          />

          <input
            ref={inputRef}
            className="h-full w-full cursor-pointer rounded-2xl bg-gray-50 pl-11 pr-4 text-base text-black outline-none transition-all duration-300 ease-in-out placeholder:text-gray-400 hover:cursor-text hover:bg-indigo-50/50 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-primary/20"
            type="text"
            enterKeyHint="search"
            placeholder="Szukaj..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              if (e.key === "Enter") showAllResults();
            }}
            aria-label="Szukaj produktów"
          />
        </div>

        <div
          className={cn(
            "invisible absolute left-0 top-14 z-30 w-full translate-y-2 overflow-hidden rounded-2xl bg-white opacity-0 shadow-2xl transition-all duration-200",
            focused && "visible top-[calc(100%+4px)] translate-y-0 opacity-100",
          )}
        >
          {products.length > 0 ? (
            <div className="flex flex-col py-2">
              {products.map((product) => (
                <Link
                  onClick={onClickItem}
                  key={product.id}
                  className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 transition-colors hover:bg-primary/10"
                  href={`/product/${product.id}`}
                >
                  <img
                    className="h-8 w-8 rounded-sm object-cover"
                    src={product.imageUrl}
                    alt={product.name}
                  />
                  <span>{product.name}</span>
                </Link>
              ))}
              <Link
                href={resultsHref}
                onClick={onClickItem}
                className="mx-2 mt-1 flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-primary transition-colors hover:bg-primary/10"
              >
                Pokaż wszystkie wyniki
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="px-4 py-4 text-center text-sm text-gray-500">
              {searchQuery ? "nie znaleziono produktów" : "Szukaj produktów..."}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
