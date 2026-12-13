"use client";

import React, { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import { Title } from "./title";
import { RangeSlider } from "./range-slider";
import { Input } from "../ui";
import { CheckboxFiltersGroup } from "./checkbox-filters-group";
import { FurnitureType, FurnitureTypeChips } from "./furniture-type-chips";
import { cn } from "@/lib/utils";
import { PRICE_MAX, PRICE_MIN, useFilters } from "../hooks/use-filters";
import { useDebounce } from "react-use";

interface Props {
  /** Усі типи меблів (категорії) для кнопок «Rodzaj mebli» */
  categories: FurnitureType[];
  className?: string;
}

export const Filters: React.FC<Props> = ({ categories, className }) => {
  const filters = useFilters();

  // Комерційні зони у URL — одразу відкриваємо відповідний розділ
  const [mainCategory, setMainCategory] = useState<"dom" | "commercial">(() =>
    filters.office_zones.size +
      filters.cafe_zones.size +
      filters.hotel_zones.size >
    0
      ? "commercial"
      : "dom",
  );
  const [commercialType, setCommercialType] = useState<
    "biuro" | "kawiarnia" | "hotel" | null
  >(() =>
    filters.office_zones.size > 0
      ? "biuro"
      : filters.cafe_zones.size > 0
        ? "kawiarnia"
        : filters.hotel_zones.size > 0
          ? "hotel"
          : null,
  );

  // Поля ціни й пошуку змінюються на кожну клавішу, а в URL ідуть із затримкою
  const [localPrices, setLocalPrices] = useState({
    priceFrom: filters.priceFrom,
    priceTo: filters.priceTo,
  });
  const [localQuery, setLocalQuery] = useState(filters.q);

  // Фільтри скинули або змінили деінде — оновлюємо поля
  useEffect(() => {
    setLocalPrices({ priceFrom: filters.priceFrom, priceTo: filters.priceTo });
  }, [filters.priceFrom, filters.priceTo]);
  useEffect(() => setLocalQuery(filters.q), [filters.q]);

  useDebounce(
    () => filters.setPrices(localPrices.priceFrom, localPrices.priceTo),
    500,
    [localPrices.priceFrom, localPrices.priceTo],
  );
  useDebounce(() => filters.setQuery(localQuery), 400, [localQuery]);

  const updateLocalPrices = (prices: number[]) => {
    setLocalPrices({
      priceFrom: prices[0],
      priceTo: prices[1],
    });
  };

  // --- ДАНІ ---
  const itemsDom = [
    { text: "Salon", value: "salon" },
    { text: "Sypialnia", value: "sypialnia" },
    { text: "Kuchnia / Jadalnia", value: "kuchnia" },
    { text: "Łazienka", value: "lazienka" },
    { text: "Przedpokój", value: "przedpokoj" },
    { text: "Pokój dziecięcy", value: "dzieciecy" },
    { text: "Gabinet domowy", value: "home-office" },
  ];

  const itemsBiuro = [
    { text: "Gabinet prezesa", value: "gabinet" },
    { text: "Open Space", value: "open-space" },
    { text: "Sala konferencyjna", value: "konferencyjna" },
    { text: "Recepcja / Lobby", value: "recepcja" },
    { text: "Strefa Chillout", value: "chillout" },
  ];

  const itemsKawiarnia = [
    { text: "Sala główna", value: "sala-glowna" },
    { text: "Bar", value: "bar" },
    { text: "Ogródek letni", value: "taras" },
    { text: "Strefa VIP", value: "vip" },
  ];

  const itemsHotel = [
    { text: "Pokój hotelowy", value: "pokoj" },
    { text: "Lobby hotelowe", value: "lobby" },
    { text: "Restauracja hotelowa", value: "restauracja" },
  ];

  return (
    <div className={className}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Title text="Filtrowanie" size="sm" as="h2" className="font-bold" />
        {filters.activeCount > 0 && (
          <button
            type="button"
            onClick={() => {
              filters.reset();
              setMainCategory("dom");
              setCommercialType(null);
            }}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Wyczyść
          </button>
        )}
      </div>

      {/* --- ПОШУК --- */}
      <div className="relative mb-6">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <Input
          type="search"
          enterKeyHint="search"
          placeholder="Szukaj w katalogu..."
          aria-label="Szukaj w katalogu"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter — шукаємо одразу, без очікування
            if (e.key === "Enter") filters.setQuery(localQuery);
          }}
          className="pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {localQuery && (
          <button
            type="button"
            onClick={() => {
              setLocalQuery("");
              filters.setQuery("");
            }}
            aria-label="Wyczyść wyszukiwanie"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* --- ТИП МЕБЛІВ --- */}
      <div className="mb-6">
        <p className="mb-3 text-sm font-bold">Rodzaj mebli</p>
        <FurnitureTypeChips
          items={categories}
          selected={filters.categories}
          onToggle={(id) => filters.toggle("categories", id)}
          onClear={() => filters.clear("categories")}
        />
      </div>

      <div className="my-6 border-t border-gray-100"></div>

      {/* --- ЦІНА --- */}
      <div className="mb-8">
        <p className="mb-3 text-sm font-bold">Cena od i do:</p>
        <div className="mb-5 flex gap-3">
          <Input
            type="number"
            placeholder="0"
            min={PRICE_MIN}
            max={PRICE_MAX}
            step={100}
            value={String(localPrices.priceFrom)}
            onChange={(e) =>
              setLocalPrices({
                ...localPrices,
                priceFrom: Number(e.target.value),
              })
            }
          />
          <Input
            type="number"
            min={100}
            max={PRICE_MAX}
            step={100}
            placeholder={String(PRICE_MAX)}
            value={String(localPrices.priceTo)}
            onChange={(e) =>
              setLocalPrices({
                ...localPrices,
                priceTo: Number(e.target.value),
              })
            }
          />
        </div>

        <RangeSlider
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={100}
          value={[localPrices.priceFrom, localPrices.priceTo]}
          onValueChange={updateLocalPrices}
        />
      </div>

      <div className="my-6 border-t border-gray-100"></div>

      {/* --- КАТЕГОРІЇ ГОЛОВНІ --- */}
      <div className="mb-6">
        <Title text="Kategoria główna" size="xs" as="h3" className="mb-3 font-bold" />

        <div className="flex flex-col gap-2">
          {/* Do domu */}
          <button
            onClick={() => {
              setMainCategory("dom");
              setCommercialType(null);
              // Очищаємо всі комерційні фільтри при переході додому
              filters.clear("office_zones", "cafe_zones", "hotel_zones");
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm font-medium transition-all",
              mainCategory === "dom"
                ? "border-violet-500 bg-violet-50 text-violet-700 shadow-sm"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
            )}
          >
            <span>🏠 Do domu</span>
            {mainCategory === "dom" && (
              <span className="h-2 w-2 rounded-full bg-violet-500"></span>
            )}
          </button>

          {/* Meble komercyjne */}
          <button
            onClick={() => {
              setMainCategory("commercial");
              // Очищаємо домашні фільтри при переході в комерцію
              filters.clear("rooms");
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm font-medium transition-all",
              mainCategory === "commercial"
                ? "border-violet-500 bg-violet-50 text-violet-700 shadow-sm"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
            )}
          >
            <span>🏢 Meble komercyjne</span>
            {mainCategory === "commercial" && (
              <span className="h-2 w-2 rounded-full bg-violet-500"></span>
            )}
          </button>
        </div>
      </div>

      {/* --- СПИСКИ --- */}

      {mainCategory === "dom" && (
        <div className="animate-fade-in">
          <CheckboxFiltersGroup
            title="Pokoje"
            name="rooms"
            className="mb-5"
            limit={6}
            defaultItems={itemsDom}
            items={itemsDom}
            loading={false}
            onClickCheckbox={(value) => filters.toggle("rooms", value)}
            selected={filters.rooms}
          />
        </div>
      )}

      {mainCategory === "commercial" && (
        <div className="animate-fade-in space-y-4">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">
              Rodzaj lokalu:
            </p>
            <div className="flex flex-col gap-2">
              {/* BIURO */}
              <button
                onClick={() => {
                  setCommercialType("biuro");
                  // Очищаємо інші категорії комерції
                  filters.clear("cafe_zones", "hotel_zones", "rooms");
                }}
                className={cn(
                  "rounded-lg border px-4 py-2 text-left text-sm transition-colors",
                  commercialType === "biuro"
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-gray-200 hover:border-gray-300",
                )}
              >
                Biuro / Gabinet
              </button>
              {commercialType === "biuro" && (
                <div className="ml-2 border-l-2 border-violet-100 py-2 pl-4">
                  <CheckboxFiltersGroup
                    title="Strefy biurowe"
                    name="office_zones"
                    limit={5}
                    defaultItems={itemsBiuro}
                    items={itemsBiuro}
                    loading={false}
                    onClickCheckbox={(value) =>
                      filters.toggle("office_zones", value)
                    }
                    selected={filters.office_zones}
                  />
                </div>
              )}

              {/* KAWIARNIA */}
              <button
                onClick={() => {
                  setCommercialType("kawiarnia");
                  // Очищаємо інші
                  filters.clear("office_zones", "hotel_zones", "rooms");
                }}
                className={cn(
                  "rounded-lg border px-4 py-2 text-left text-sm transition-colors",
                  commercialType === "kawiarnia"
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-gray-200 hover:border-gray-300",
                )}
              >
                Restauracja / Kawiarnia
              </button>
              {commercialType === "kawiarnia" && (
                <div className="ml-2 border-l-2 border-violet-100 py-2 pl-4">
                  <CheckboxFiltersGroup
                    title="Strefy lokalu"
                    name="cafe_zones"
                    limit={5}
                    defaultItems={itemsKawiarnia}
                    items={itemsKawiarnia}
                    loading={false}
                    onClickCheckbox={(value) =>
                      filters.toggle("cafe_zones", value)
                    }
                    selected={filters.cafe_zones}
                  />
                </div>
              )}

              {/* HOTEL */}
              <button
                onClick={() => {
                  setCommercialType("hotel");
                  // Очищаємо інші
                  filters.clear("office_zones", "cafe_zones", "rooms");
                }}
                className={cn(
                  "rounded-lg border px-4 py-2 text-left text-sm transition-colors",
                  commercialType === "hotel"
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-gray-200 hover:border-gray-300",
                )}
              >
                Hotel / Lobby
              </button>
              {commercialType === "hotel" && (
                <div className="ml-2 border-l-2 border-violet-100 py-2 pl-4">
                  <CheckboxFiltersGroup
                    title="Strefy hotelowe"
                    name="hotel_zones"
                    limit={5}
                    defaultItems={itemsHotel}
                    items={itemsHotel}
                    loading={false}
                    onClickCheckbox={(value) =>
                      filters.toggle("hotel_zones", value)
                    }
                    selected={filters.hotel_zones}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
