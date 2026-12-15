"use client";

import React from "react";
import { useSearchParams } from "next/navigation";

/** Закріплена верхня панель (100px) + відступ; так само стоїть бічна панель */
const STICKY_OFFSET = 120;
const DESKTOP = "(min-width: 1024px)";

/**
 * Десктоп: фільтр змінився, коли користувач був у каталозі, — ставимо
 * початок списку одразу під верхню панель. Інакше список ставав коротшим
 * і браузер кидав сторінку у футер, а «Wszystkie» повертало банер згори
 * й зсувало все вниз. Бічна панель уже стоїть на цій висоті, тож лишається
 * на місці. Ще до малювання і без анімації — щоб нічого не смикалось.
 * (На телефоні це робить MobileCatalogBar.)
 */
export const CatalogScrollAnchor: React.FC = () => {
  const ref = React.useRef<HTMLDivElement>(null);
  const search = useSearchParams().toString();
  const prevSearch = React.useRef(search);
  // Чи був користувач у каталозі перед зміною (рахуємо за старою сторінкою)
  const inCatalog = React.useRef(false);

  const target = React.useCallback(() => {
    const el = ref.current;
    if (!el) return 0;
    return el.getBoundingClientRect().top + window.scrollY - STICKY_OFFSET;
  }, []);

  React.useEffect(() => {
    const update = () => {
      inCatalog.current = window.scrollY >= target() - 1;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [target]);

  React.useLayoutEffect(() => {
    if (search === prevSearch.current) return;
    prevSearch.current = search;
    if (!window.matchMedia(DESKTOP).matches || !inCatalog.current) return;

    window.scrollTo({ top: Math.max(0, target()), behavior: "instant" });
  }, [search, target]);

  return <div ref={ref} aria-hidden="true" />;
};
