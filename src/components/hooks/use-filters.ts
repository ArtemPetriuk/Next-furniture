import React from "react";
import qs from "qs";
import { useSearchParams } from "next/navigation";
import { useUpdateSearch } from "./use-update-search";

/** Межі повзунка ціни. Крайні значення означають «без обмеження» і в URL не пишуться. */
export const PRICE_MIN = 0;
export const PRICE_MAX = 10000;

const SET_KEYS = [
  "categories",
  "rooms",
  "office_zones",
  "cafe_zones",
  "hotel_zones",
] as const;

type SetKey = (typeof SET_KEYS)[number];

/** Усі параметри адреси, якими керують фільтри */
const FILTER_KEYS = [...SET_KEYS, "priceFrom", "priceTo", "q"];

export type FilterState = Record<SetKey, Set<string>> & {
  priceFrom: number;
  priceTo: number;
  /** Текст пошуку в каталозі (?q=) */
  q: string;
};

const readState = (params: URLSearchParams): FilterState => {
  const set = (key: SetKey) =>
    new Set((params.get(key) ?? "").split(",").filter(Boolean));
  const num = (key: string, fallback: number) => {
    const value = Number(params.get(key));
    return params.has(key) && Number.isFinite(value) ? value : fallback;
  };

  return {
    categories: set("categories"),
    rooms: set("rooms"),
    office_zones: set("office_zones"),
    cafe_zones: set("cafe_zones"),
    hotel_zones: set("hotel_zones"),
    priceFrom: num("priceFrom", PRICE_MIN),
    priceTo: num("priceTo", PRICE_MAX),
    q: params.get("q") ?? "",
  };
};

/** Частина URL, яку задають фільтри (без сортування). */
const toQuery = (state: FilterState) =>
  qs.stringify(
    {
      ...Object.fromEntries(
        SET_KEYS.map((key) => [key, Array.from(state[key])]),
      ),
      priceFrom: state.priceFrom > PRICE_MIN ? state.priceFrom : undefined,
      priceTo: state.priceTo < PRICE_MAX ? state.priceTo : undefined,
      q: state.q.trim() || undefined,
    },
    { arrayFormat: "comma", skipNulls: true },
  );

/**
 * Стан фільтрів каталогу. Джерело правди — URL: фільтри є одночасно в бічній
 * панелі, у шторці й у панелі на телефоні, тож кожна копія підхоплює зміни,
 * зроблені іншою, а свої зміни записує в URL (сортування зберігається).
 */
export const useFilters = () => {
  const searchParams = useSearchParams();
  const updateSearch = useUpdateSearch();

  const [state, setState] = React.useState(() => readState(searchParams));
  // Що зараз в URL з погляду цієї копії: так відрізняємо свої зміни від чужих
  const syncedQuery = React.useRef(toQuery(state));

  // URL змінився ззовні (інша копія фільтрів, пошук, «Wyczyść») — підхоплюємо
  React.useEffect(() => {
    const next = readState(searchParams);
    const query = toQuery(next);
    if (query === syncedQuery.current) return;
    syncedQuery.current = query;
    setState(next);
  }, [searchParams]);

  // Користувач змінив фільтр у цій копії — пишемо в URL
  React.useEffect(() => {
    const query = toQuery(state);
    if (query === syncedQuery.current) return;
    syncedQuery.current = query;

    // Решта параметрів (сортування) лишається як є
    updateSearch((params) => {
      FILTER_KEYS.forEach((key) => params.delete(key));
      new URLSearchParams(query).forEach((value, key) =>
        params.set(key, value),
      );
    });
    // updateSearch навмисно не в залежностях: пишемо лише на зміну стану
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const toggle = React.useCallback((key: SetKey, value: string) => {
    setState((prev) => {
      const next = new Set(prev[key]);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...prev, [key]: next };
    });
  }, []);

  const clear = React.useCallback((...keys: SetKey[]) => {
    setState((prev) => {
      if (keys.every((key) => prev[key].size === 0)) return prev;
      const next = { ...prev };
      keys.forEach((key) => (next[key] = new Set()));
      return next;
    });
  }, []);

  const setPrices = React.useCallback((priceFrom: number, priceTo: number) => {
    setState((prev) =>
      prev.priceFrom === priceFrom && prev.priceTo === priceTo
        ? prev
        : { ...prev, priceFrom, priceTo },
    );
  }, []);

  const setQuery = React.useCallback((q: string) => {
    setState((prev) => (prev.q === q ? prev : { ...prev, q }));
  }, []);

  const reset = React.useCallback(() => {
    setState(readState(new URLSearchParams()));
  }, []);

  const activeCount =
    SET_KEYS.reduce((sum, key) => sum + state[key].size, 0) +
    (state.priceFrom > PRICE_MIN || state.priceTo < PRICE_MAX ? 1 : 0) +
    (state.q.trim() ? 1 : 0);

  return {
    ...state,
    activeCount,
    toggle,
    clear,
    setPrices,
    setQuery,
    reset,
  };
};
