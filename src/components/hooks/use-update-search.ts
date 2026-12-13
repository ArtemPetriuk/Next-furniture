import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Адреса, яку вже відправили, але сторінка з сервера ще не прийшла. Поки так,
// useSearchParams() показує старі параметри, і друга швидка зміна (тип меблів,
// а одразу за ним сортування) затерла б першу. Спільна для всіх компонентів.
let pending: { pathname: string; search: string } | null = null;

/**
 * Змінює параметри поточної адреси без прокрутки. Кожна зміна будується
 * поверх попередньої, навіть якщо та ще в дорозі.
 */
export const useUpdateSearch = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Будь-яка завершена навігація (наша чи посилання) — URL знову актуальний.
  // Перший запуск пропускаємо: щойно відкрита шторка не має скидати чужу зміну.
  const seen = React.useRef(searchParams.toString());
  React.useEffect(() => {
    const search = searchParams.toString();
    if (search === seen.current) return;
    seen.current = search;
    pending = null;
  }, [searchParams]);

  return React.useCallback(
    (change: (params: URLSearchParams) => void) => {
      const base =
        pending?.pathname === pathname
          ? pending.search
          : searchParams.toString();
      const params = new URLSearchParams(base);
      change(params);
      const search = params.toString();
      if (search === base) return;

      pending = { pathname, search };
      router.push(search ? `${pathname}?${search}` : pathname, {
        scroll: false,
      });
    },
    [router, pathname, searchParams],
  );
};
