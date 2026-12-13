"use client";

import React from "react";
import dynamic from "next/dynamic";
import Image, { getImageProps } from "next/image";
import { canOptimizeImage } from "@/lib/image-src";
import {
  Additionally,
  Color,
  ProductColorImage,
  ProductItem,
} from "@prisma/client";
import { Check, Loader2, PackageX, Rotate3d } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRODUCT_IMAGE_SIZES, ProductImage } from "./product-image";
import { Title } from "./title";
import { Button } from "../ui";
import { Additionallys } from "./additionally";
import { PurchaseTerms } from "./purchase-terms";
import {
  getVariantLabel,
  isItemInStock,
  useFurnitureOptions,
} from "../hooks/use-furniture-option";
import {
  getAddonFeature,
  getProduct3dModel,
  Model3dFeature,
} from "./product-3d/registry";

/** three.js завантажується лише тоді, коли покупець відкриває 3D. */
const ProductViewer3D = dynamic(
  () => import("./product-3d/product-viewer-3d"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center gap-2 bg-[#f3f0eb] text-sm text-gray-500">
        <Loader2 size={18} className="animate-spin" />
        Ładowanie modelu 3D…
      </div>
    ),
  },
);

/** Від скількох штук показуємо попередження «Ostatnie N szt.». */
const LOW_STOCK_THRESHOLD = 3;

interface Props {
  imageUrl: string;
  name: string;
  additionally?: Additionally[];
  colors?: Color[];
  items: ProductItem[];
  loading?: boolean;
  onSubmit: (
    itemId: number,
    additionally: number[],
    colorId?: number,
  ) => void | Promise<void>;
  className?: string;
  id: number;
  description?: string | null;
  /** Додаткові ракурси (галерея). */
  images?: string[];
  /** Фото товару в конкретних кольорах. */
  colorImages?: ProductColorImage[];
  /** Умови доставки й повернення під кнопкою (на сторінці товару, не в модалці) */
  showPurchaseTerms?: boolean;
  /** Тег назви товару: h1 на сторінці товару, h3 у модалці */
  titleAs?: "h1" | "h3";
}

/** Чи світлий колір (щоб галочка на ньому була темною, а не білою). */
const isLightColor = (hex: string) => {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
};

const sectionTitleClass =
  "mb-3 text-sm font-bold uppercase tracking-wide text-gray-800/80";

export const ChooseFurnitureForm: React.FC<Props> = ({
  name,
  items,
  imageUrl,
  loading,
  onSubmit,
  className,
  additionally = [],
  colors = [],
  id,
  description,
  images,
  colorImages,
  showPurchaseTerms = false,
  titleAs = "h3",
}) => {
  const textDetails = description || "Komfort i styl na co dzień";

  const {
    currentItem,
    selectItem,
    selectedColor,
    selectColor,
    selectedAdditionally,
    toggleAdditionally,
    totalPrice,
    isOutOfStock,
    isSoldOut,
    gallery,
    activeImage,
    selectImage,
    orderedColors,
    photoColor,
  } = useFurnitureOptions({
    items,
    colors,
    additionally,
    imageUrl,
    images,
    colorImages,
  });

  const model3d = getProduct3dModel(id);
  const [show3d, setShow3d] = React.useState(false);
  // Вибрані додатки, які 3D-модель показує з анімацією (шкіра, подушки…)
  const features3d = additionally
    .filter((a) => selectedAdditionally.has(a.id))
    .map((a) => getAddonFeature(model3d, a.name))
    .filter((f): f is Model3dFeature => !!f);
  // Вибрали такий додаток → одразу показуємо 3D, щоб було видно анімацію
  const handleAdditionally = (item: Additionally) => {
    if (!selectedAdditionally.has(item.id) && getAddonFeature(model3d, item.name)) {
      setShow3d(true);
    }
    toggleAdditionally(item.id);
  };
  const showPhoto = (url: string) => {
    setShow3d(false);
    selectImage(url);
  };

  // Підвантажуємо фото кольорів і ракурсів заздалегідь, щоб перемикання було миттєвим.
  // Ті самі адреси й розміри, що й у ProductImage (інакше кеш не знадобиться),
  // і лише коли браузер вільний, щоб не відбирати канал у головного фото.
  React.useEffect(() => {
    const urls = [
      ...(images ?? []),
      ...(colorImages ?? []).flatMap((ci) => [ci.imageUrl, ...(ci.images ?? [])]),
    ];
    const preload = () => {
      urls.forEach((url) => {
        const { props } = getImageProps({
          src: url,
          alt: "",
          fill: true,
          sizes: PRODUCT_IMAGE_SIZES,
          unoptimized: !canOptimizeImage(url),
        });
        const img = new window.Image();
        if (props.sizes) img.sizes = props.sizes;
        if (props.srcSet) img.srcset = props.srcSet;
        img.src = props.src;
      });
    };

    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 1500);
    return () => clearTimeout(id);
  }, [images, colorImages]);

  const canSubmit = !loading && !isOutOfStock && totalPrice > 0;

  const handleSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentItem || !canSubmit) return;

    try {
      await onSubmit(
        currentItem.id,
        Array.from(selectedAdditionally),
        selectedColor?.id,
      );
    } catch (error) {
      console.error("Błąd podczas dodawania do koszyka:", error);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={cn(
        className,
        "flex h-auto flex-1 flex-col md:min-h-[500px] md:flex-row",
      )}
    >
      {/* ЛІВА ЧАСТИНА (ФОТО); на телефоні — зверху на всю ширину */}
      <div className="relative aspect-[4/5] w-full rounded-t-3xl bg-[#F5F5F7] sm:aspect-[4/3] md:aspect-auto md:w-[50%] md:rounded-l-3xl md:rounded-tr-none">
        {/* Рамка з відступом від країв панелі */}
        <div className="absolute inset-3 overflow-hidden rounded-2xl shadow-sm sm:inset-6 sm:rounded-3xl">
          {show3d && model3d ? (
            <ProductViewer3D
              model={model3d}
              color={selectedColor?.hex}
              variant={currentItem ? getVariantLabel(currentItem) : undefined}
              features={features3d}
            />
          ) : (
            <ProductImage imageUrl={activeImage} id={id} alt={name} />
          )}

          {/* МІНІАТЮРИ поверх фото — якщо є що перемикати (кілька фото або 3D) */}
          {(gallery.length > 1 || model3d) && (
            <>
              <div
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t to-transparent",
                  show3d ? "from-black/15" : "from-black/45",
                )}
              />
              <div className="absolute inset-x-0 bottom-4 flex flex-wrap justify-center gap-3 px-4">
                {gallery.map((url, index) => {
                  const isActive = !show3d && url === activeImage;

                  return (
                    <button
                      key={url}
                      type="button"
                      aria-label={`Zdjęcie ${index + 1}`}
                      aria-pressed={isActive}
                      onClick={() => showPhoto(url)}
                      className={cn(
                        // Біла рамка (ring-offset) є завжди; при виборі плавно з'являється фіолетове кільце.
                        "h-12 w-12 overflow-hidden rounded-lg bg-white shadow-md ring-2 ring-offset-2 ring-offset-white transition-[box-shadow,opacity,transform] duration-200 ease-out focus-visible:outline-none active:scale-95 sm:h-14 sm:w-14",
                        isActive
                          ? "ring-violet-600"
                          : "opacity-80 ring-transparent hover:opacity-100 focus-visible:opacity-100",
                      )}
                    >
                      <Image
                        src={url}
                        alt=""
                        width={56}
                        height={56}
                        unoptimized={!canOptimizeImage(url)}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}

                {/* 3D-модель — остання «мініатюра», у вибраному кольорі */}
                {model3d && (
                  <button
                    type="button"
                    aria-label="Model 3D"
                    aria-pressed={show3d}
                    onClick={() => setShow3d(true)}
                    className={cn(
                      "flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg bg-white text-gray-700 shadow-md ring-2 ring-offset-2 ring-offset-white transition-[box-shadow,opacity,transform] duration-200 ease-out focus-visible:outline-none active:scale-95 sm:h-14 sm:w-14",
                      show3d
                        ? "text-violet-700 ring-violet-600"
                        : "opacity-80 ring-transparent hover:opacity-100 focus-visible:opacity-100",
                    )}
                  >
                    <Rotate3d size={20} />
                    <span className="text-[10px] font-bold leading-none">3D</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ПРАВА ЧАСТИНА (КОНТЕНТ) */}
      <div className="flex flex-1 flex-col justify-between rounded-b-3xl bg-white p-5 sm:p-8 md:rounded-r-3xl md:rounded-bl-none">
        <div className="flex h-full flex-col overflow-hidden">
          <div className="mb-6 flex-shrink-0">
            <Title
              text={name}
              size="md"
              as={titleAs}
              className="mb-2 text-2xl font-extrabold text-gray-900"
            />
            <p className="text-sm leading-relaxed text-gray-500">
              {textDetails}
            </p>
          </div>

          <div className="custom-scrollbar flex-1 space-y-6 md:-mr-2 md:overflow-y-auto md:pr-2">
            {/* ТОВАР ПОВНІСТЮ РОЗПРОДАНИЙ */}
            {isSoldOut && (
              <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600">
                <PackageX size={18} className="mt-0.5 shrink-0 text-gray-400" />
                <span>
                  Produkt jest chwilowo niedostępny. Zajrzyj do nas wkrótce —
                  uzupełniamy magazyn.
                </span>
              </div>
            )}

            {/* ВАРІАНТИ */}
            {items.length > 0 && (
              <div>
                <h2 className={sectionTitleClass}>Wybierz wariant:</h2>
                <div className="flex flex-col gap-2.5">
                  {items.map((item) => {
                    const inStock = isItemInStock(item);
                    const isSelected = inStock && currentItem?.id === item.id;
                    const isLowStock =
                      inStock && item.stock <= LOW_STOCK_THRESHOLD;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!inStock}
                        aria-pressed={isSelected}
                        onClick={() => selectItem(item.id)}
                        className={cn(
                          "group flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200 ease-in-out",
                          !inStock
                            ? "cursor-not-allowed border-gray-100 bg-gray-50 opacity-60"
                            : isSelected
                              ? "border-violet-600 bg-violet-50 shadow-sm ring-1 ring-violet-600/20"
                              : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50 hover:shadow-md",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                              isSelected
                                ? "border-violet-600 bg-violet-600 text-white"
                                : "border-gray-300 bg-white",
                            )}
                          >
                            <Check
                              size={12}
                              strokeWidth={3}
                              className={cn(
                                "transition-all duration-200 ease-out",
                                isSelected
                                  ? "scale-100 opacity-100"
                                  : "scale-50 opacity-0",
                              )}
                            />
                          </span>

                          <span className="flex flex-col items-start">
                            <span
                              className={cn(
                                "text-sm transition-colors",
                                isSelected
                                  ? "font-semibold text-violet-700"
                                  : "text-gray-700",
                              )}
                            >
                              {getVariantLabel(item)}
                            </span>
                            {!inStock ? (
                              <span className="text-[10px] font-bold uppercase text-red-500">
                                Brak w magazynie
                              </span>
                            ) : (
                              isLowStock && (
                                <span className="text-[10px] font-bold uppercase text-orange-500">
                                  Ostatnie {item.stock} szt.
                                </span>
                              )
                            )}
                          </span>
                        </span>

                        <span
                          className={cn(
                            "text-sm font-medium tabular-nums",
                            !inStock
                              ? "text-gray-400 line-through"
                              : isSelected
                                ? "text-violet-900"
                                : "text-gray-500 group-hover:text-gray-900",
                          )}
                        >
                          {item.price} zł
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* КОЛЬОРИ */}
            {colors.length > 0 && (
              <div>
                <h2 className={sectionTitleClass}>
                  Kolor:
                  {selectedColor && (
                    <span
                      key={selectedColor.id}
                      className="ml-2 font-medium normal-case tracking-normal text-gray-900 duration-300 animate-in fade-in"
                    >
                      {selectedColor.name}
                    </span>
                  )}
                </h2>
                <div className="flex flex-wrap items-center gap-3 p-1">
                  {orderedColors.map((color) => {
                    const isSelected = selectedColor?.id === color.id;

                    return (
                      <button
                        key={color.id}
                        type="button"
                        title={color.name}
                        aria-label={color.name}
                        aria-pressed={isSelected}
                        onClick={() => selectColor(color.id)}
                        style={{ backgroundColor: color.hex }}
                        className={cn(
                          // Кільце є завжди (прозоре) → при виборі плавно змінюється лише його колір, без стрибків розміру.
                          "relative h-9 w-9 rounded-full ring-2 ring-offset-2 ring-offset-white transition-[box-shadow,transform] duration-200 ease-out focus-visible:outline-none active:scale-95",
                          isSelected
                            ? "ring-violet-600"
                            : "ring-transparent hover:ring-gray-300 focus-visible:ring-gray-400",
                        )}
                      >
                        <span className="absolute inset-0 rounded-full border border-black/10" />
                        <Check
                          size={16}
                          strokeWidth={3}
                          className={cn(
                            "absolute inset-0 m-auto transition-all duration-200 ease-out",
                            isLightColor(color.hex)
                              ? "text-gray-900"
                              : "text-white",
                            isSelected
                              ? "scale-100 opacity-100"
                              : "scale-50 opacity-0",
                          )}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Фото вибраного кольору ще немає — чесно кажемо, що на фото інший */}
                {photoColor && !show3d && (
                  <p
                    key={photoColor.id}
                    className="mt-2 text-xs text-gray-500 duration-300 animate-in fade-in"
                  >
                    Na zdjęciu kolor: {photoColor.name}
                  </p>
                )}
              </div>
            )}

            {/* ДОДАТКИ */}
            {additionally.length > 0 && (
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <h2 className={sectionTitleClass}>Dodatki:</h2>
                <div
                  className={cn(
                    "w-full",
                    additionally.length > 3 &&
                      "custom-scrollbar md:max-h-[220px] md:overflow-y-auto md:pr-2",
                  )}
                >
                  <div className="grid grid-cols-2 gap-3 pb-1 sm:grid-cols-3">
                    {additionally.map((item) => (
                      <Additionallys
                        key={item.id}
                        name={item.name}
                        price={item.price}
                        imageUrl={item.imageUrl}
                        onClick={() => handleAdditionally(item)}
                        active={selectedAdditionally.has(item.id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* КНОПКА */}
        <div className="mt-6 flex-shrink-0 border-t border-gray-100 pt-4">
          <Button
            loading={loading}
            type="button"
            className={cn(
              "h-[55px] w-full rounded-2xl text-base font-bold transition-transform active:scale-[0.98]",
              isOutOfStock
                ? "bg-gray-200 text-gray-500 shadow-none"
                : "bg-violet-600 text-white shadow-lg shadow-violet-500/20 hover:bg-violet-700",
            )}
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {isOutOfStock ? (
              <span className="flex items-center gap-2">
                <PackageX size={20} />
                Brak w magazynie
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                Dodaj do koszyka
                <span className="mx-1 h-1 w-1 rounded-full bg-white/50" />
                <span className="tabular-nums">{totalPrice} zł</span>
              </span>
            )}
          </Button>

          {showPurchaseTerms && (
            <PurchaseTerms itemsTotal={totalPrice} className="mt-3" />
          )}
        </div>
      </div>
    </div>
  );
};
