"use client";
/* eslint-disable @next/next/no-img-element -- прев'ю довільного URL, який ще не в next/image */

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { Check, ImageIcon, Loader2, Plus, Trash2 } from "lucide-react";
import { createProduct } from "@/app/actions/create-product";
import { updateProduct } from "@/app/actions/update-product";
import { cn } from "@/lib/utils";
import { formatPLN, pluralizeVariants } from "@/lib/order-summary";
import { isValidImageUrl } from "@/lib/product-schema";

interface Category {
  id: number;
  name: string;
}

interface Addition {
  id: number;
  name: string;
  price: number;
  imageUrl: string;
}

/** Приміщення або зона, за якою товар знаходять фільтри каталогу */
interface Room {
  id: number;
  name: string;
  group: string[];
}

/** Наявний товар — форма відкривається в режимі редагування. */
export interface EditableProduct {
  id: number;
  name: string;
  description: string;
  imageUrl: string;
  categoryId: number;
  additionallyIds: number[];
  filterOptionIds: number[];
  colors: { id: number; name: string; hex: string }[];
  variants: { id: number; options: string; price: number; stock: number }[];
}

interface Props {
  categories: Category[];
  additions: Addition[];
  rooms: Room[];
  product?: EditableProduct;
}

type Variant = {
  key: number;
  /** id наявного ProductItem; у нового варіанта його немає */
  id?: number;
  /** stock на момент відкриття форми, щоб надсилати лише змінений */
  initialStock?: number;
  options: string;
  price: string;
  stock: string;
};

type Color = {
  key: number;
  /** id наявного кольору; у нового його немає */
  id?: number;
  name: string;
  hex: string;
};

const NEW_COLOR_HEX = "#9ca3af";

const DESCRIPTION_MAX = 5000;

const fieldClass =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10";

const initialVariants = (product?: EditableProduct): Variant[] =>
  product?.variants.length
    ? product.variants.map((v, i) => ({
        key: i,
        id: v.id,
        initialStock: v.stock,
        options: v.options,
        price: String(v.price),
        stock: String(v.stock),
      }))
    : [{ key: 0, options: "", price: "", stock: "" }];

export const ProductForm: React.FC<Props> = ({
  categories,
  additions,
  rooms,
  product,
}) => {
  const isEdit = Boolean(product);
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);

  const [name, setName] = React.useState(product?.name ?? "");
  const [description, setDescription] = React.useState(
    product?.description ?? "",
  );
  const [imageUrl, setImageUrl] = React.useState(product?.imageUrl ?? "");
  const [imageFailed, setImageFailed] = React.useState(false);
  const [categoryId, setCategoryId] = React.useState(
    product
      ? String(product.categoryId)
      : categories[0]
        ? String(categories[0].id)
        : "",
  );
  const [variants, setVariants] = React.useState(() =>
    initialVariants(product),
  );
  const nextKey = React.useRef(variants.length);
  const [selectedAdditions, setSelectedAdditions] = React.useState<number[]>(
    product?.additionallyIds ?? [],
  );

  const [colors, setColors] = React.useState<Color[]>(() =>
    (product?.colors ?? []).map((color, key) => ({ ...color, key })),
  );
  const nextColorKey = React.useRef(colors.length);
  const [selectedRooms, setSelectedRooms] = React.useState<number[]>(
    product?.filterOptionIds ?? [],
  );
  // Те саме приміщення буває і в домі, і в готелі: показуємо його один раз
  const roomGroups = [
    { label: "Do domu", items: rooms.filter((r) => r.group.includes("dom")) },
    {
      label: "Tylko do firm",
      items: rooms.filter((r) => !r.group.includes("dom")),
    },
  ].filter(({ items }) => items.length > 0);

  const removedColors = product
    ? product.colors.length - colors.filter((c) => c.id).length
    : 0;
  const removedCount = product
    ? product.variants.length - variants.filter((v) => v.id).length
    : 0;

  const trimmedUrl = imageUrl.trim();
  const urlLooksValid = isValidImageUrl(trimmedUrl);
  const showPreview = urlLooksValid && !imageFailed;

  const prices = variants
    .map((v) => Number(v.price))
    .filter((p) => Number.isInteger(p) && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const totalStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Math.floor(Number(v.stock) || 0)),
    0,
  );
  const categoryName = categories.find(
    (c) => String(c.id) === categoryId,
  )?.name;

  const updateVariant = (key: number, field: keyof Variant, value: string) =>
    setVariants((list) =>
      list.map((v) => (v.key === key ? { ...v, [field]: value } : v)),
    );

  const addVariant = () =>
    setVariants((list) => [
      ...list,
      { key: nextKey.current++, options: "", price: "", stock: "" },
    ]);

  const removeVariant = (key: number) =>
    setVariants((list) => list.filter((v) => v.key !== key));

  const toggleAddition = (id: number) =>
    setSelectedAdditions((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );

  const updateColor = (key: number, field: "name" | "hex", value: string) =>
    setColors((list) =>
      list.map((c) => (c.key === key ? { ...c, [field]: value } : c)),
    );

  const addColor = () =>
    setColors((list) => [
      ...list,
      { key: nextColorKey.current++, name: "", hex: NEW_COLOR_HEX },
    ]);

  const removeColor = (key: number) =>
    setColors((list) => list.filter((c) => c.key !== key));

  const toggleRoom = (id: number) =>
    setSelectedRooms((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!urlLooksValid) {
      toast.error("Zdjęcie: podaj ścieżkę /images/... lub link https://");
      return;
    }

    setIsLoading(true);
    const data = {
      name,
      description,
      imageUrl: trimmedUrl,
      categoryId: Number(categoryId),
      additionallyIds: selectedAdditions,
      filterOptionIds: selectedRooms,
      colors: colors.map(({ id, name, hex }) => ({ id, name, hex })),
      variants: variants.map((v) => {
        const stock = Number(v.stock) || 0;
        return {
          id: v.id,
          options: v.options,
          price: Number(v.price) || 0,
          stock: stock === v.initialStock ? undefined : stock,
        };
      }),
    };
    const result = product
      ? await updateProduct(product.id, data)
      : await createProduct(data);

    if (result.success) {
      toast.success(isEdit ? "Zmiany zapisane" : "Produkt został dodany!");
      // Лоадер лишається до переходу, щоб форму не відправили вдруге
      router.push("/admin/inventory");
      router.refresh();
    } else {
      toast.error(result.error || "Wystąpił błąd podczas zapisu.");
      setIsLoading(false);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {/* 1. Podstawowe informacje */}
        <FormSection
          step={1}
          title="Podstawowe informacje"
          description="Nazwa, kategoria i opis widoczne na stronie produktu."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Field label="Nazwa produktu" htmlFor="name">
              <input
                id="name"
                required
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Sofa Milano"
                className={fieldClass}
              />
            </Field>
            <Field label="Kategoria" htmlFor="categoryId">
              <select
                id="categoryId"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={cn(fieldClass, "cursor-pointer")}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label="Opis"
            htmlFor="description"
            hint={`${description.length} / ${DESCRIPTION_MAX}`}
          >
            <textarea
              id="description"
              required={!isEdit}
              rows={4}
              maxLength={DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Materiały, wymiary, zalety…"
              className={cn(fieldClass, "h-auto resize-y py-3")}
            />
          </Field>
        </FormSection>

        {/* 2. Zdjęcie */}
        <FormSection
          step={2}
          title="Zdjęcie"
          description="Ścieżka do pliku w /public (np. /images/sofa.webp) lub link https://."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <Field
              label="Adres zdjęcia"
              htmlFor="imageUrl"
              error={
                trimmedUrl && !urlLooksValid
                  ? "Adres musi zaczynać się od / lub https://"
                  : trimmedUrl && imageFailed
                    ? "Nie udało się wczytać zdjęcia z tego adresu"
                    : undefined
              }
            >
              <input
                id="imageUrl"
                required
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setImageFailed(false);
                }}
                placeholder="/images/nazwa-produktu.webp"
                className={fieldClass}
              />
            </Field>
            <div className="flex aspect-square w-32 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-[#F5F5F7] sm:w-full">
              {showPreview ? (
                <img
                  key={trimmedUrl}
                  src={trimmedUrl}
                  alt="Podgląd zdjęcia"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ImageIcon size={28} className="text-gray-300" aria-hidden />
              )}
            </div>
          </div>
        </FormSection>

        {/* 3. Warianty */}
        <FormSection
          step={3}
          title="Warianty"
          description="Każdy wariant (np. rozmiar lub wersja) ma własną cenę i stan magazynowy."
        >
          <div className="hidden grid-cols-[minmax(0,1fr)_8rem_8rem_2.25rem] gap-3 px-1 text-xs font-medium uppercase tracking-wide text-gray-400 sm:grid">
            <span>Nazwa opcji</span>
            <span>Cena</span>
            <span>Stan</span>
            <span className="sr-only">Usuń</span>
          </div>
          <ul className="flex flex-col gap-3">
            {variants.map((variant, index) => (
              <li
                key={variant.key}
                className="grid grid-cols-2 gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_2.25rem] sm:border-0 sm:bg-transparent sm:p-0"
              >
                <label className="col-span-2 sm:col-span-1">
                  <span className="mb-1 block text-xs font-medium text-gray-500 sm:sr-only">
                    Nazwa opcji
                  </span>
                  <input
                    // У старих товарів бувають варіанти без назви (у магазині «Standard»)
                    required={!variant.id}
                    maxLength={200}
                    value={variant.options}
                    onChange={(e) =>
                      updateVariant(variant.key, "options", e.target.value)
                    }
                    placeholder={index === 0 ? "np. 200 × 90 cm" : "Opcja"}
                    className={fieldClass}
                  />
                </label>
                <SuffixInput
                  label="Cena"
                  suffix="zł"
                  min={1}
                  value={variant.price}
                  onChange={(v) => updateVariant(variant.key, "price", v)}
                />
                <SuffixInput
                  label="Stan"
                  suffix="szt."
                  min={0}
                  value={variant.stock}
                  onChange={(v) => updateVariant(variant.key, "stock", v)}
                />
                <button
                  type="button"
                  onClick={() => removeVariant(variant.key)}
                  disabled={variants.length === 1}
                  title="Usuń wariant"
                  aria-label={`Usuń wariant ${index + 1}`}
                  className="col-span-2 flex h-11 items-center justify-center gap-2 self-end rounded-xl text-sm text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30 sm:col-span-1 sm:w-9"
                >
                  <Trash2 size={18} aria-hidden />
                  <span className="sm:hidden">Usuń wariant</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={addVariant}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 text-sm font-semibold text-gray-500 transition-colors hover:border-violet-300 hover:bg-violet-50/50 hover:text-violet-700"
          >
            <Plus size={16} aria-hidden />
            Dodaj wariant
          </button>
          {removedCount > 0 && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
              Usunięte warianty ({removedCount}) znikną po zapisaniu — także z
              koszyków klientów. Złożone zamówienia pozostaną bez zmian.
            </p>
          )}
        </FormSection>

        {/* 4. Kolory */}
        <FormSection
          step={4}
          title="Kolory"
          description="Klient wybiera jeden z nich na stronie produktu. Bez kolorów wybór się nie pojawi."
        >
          {colors.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {colors.map((color, index) => (
                <li key={color.key} className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={`Odcień koloru ${index + 1}`}
                    value={color.hex}
                    onChange={(e) =>
                      updateColor(color.key, "hex", e.target.value)
                    }
                    className="h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-gray-200 bg-white p-1"
                  />
                  <input
                    required
                    maxLength={60}
                    aria-label={`Nazwa koloru ${index + 1}`}
                    value={color.name}
                    onChange={(e) =>
                      updateColor(color.key, "name", e.target.value)
                    }
                    placeholder="np. Beżowy"
                    className={fieldClass}
                  />
                  <button
                    type="button"
                    onClick={() => removeColor(color.key)}
                    title="Usuń kolor"
                    aria-label={`Usuń kolor ${index + 1}`}
                    className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={addColor}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 text-sm font-semibold text-gray-500 transition-colors hover:border-violet-300 hover:bg-violet-50/50 hover:text-violet-700"
          >
            <Plus size={16} aria-hidden />
            Dodaj kolor
          </button>
          {removedColors > 0 && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
              Usunięte kolory ({removedColors}) znikną po zapisaniu razem ze
              swoimi zdjęciami — także z koszyków klientów. Złożone zamówienia
              pozostaną bez zmian.
            </p>
          )}
        </FormSection>

        {/* 5. Pomieszczenia */}
        {roomGroups.length > 0 && (
          <FormSection
            step={5}
            title="Pomieszczenia"
            description="Według nich działają filtry w katalogu. Można wybrać kilka."
          >
            {roomGroups.map(({ label, items }) => (
              <fieldset key={label}>
                <legend className="mb-2 text-sm font-medium text-gray-700">
                  {label}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {items.map((room) => {
                    const checked = selectedRooms.includes(room.id);
                    return (
                      <label
                        key={room.id}
                        className={cn(
                          "relative flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-violet-500/20",
                          checked
                            ? "border-violet-500 bg-violet-50 font-medium text-violet-700"
                            : "border-gray-200 text-gray-600 hover:border-violet-300",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRoom(room.id)}
                          className="sr-only"
                        />
                        {checked && (
                          <Check size={14} strokeWidth={3} aria-hidden />
                        )}
                        {room.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </FormSection>
        )}

        {/* 6. Dodatki */}
        {additions.length > 0 && (
          <FormSection
            step={6}
            title="Dodatki"
            description="Opcjonalne akcesoria, które klient może dobrać do produktu."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {additions.map((item) => {
                const checked = selectedAdditions.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={cn(
                      "relative flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-violet-500/20",
                      checked
                        ? "border-violet-500 bg-violet-50/60"
                        : "border-gray-200 hover:border-violet-300",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddition(item.id)}
                      className="sr-only"
                    />
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      className="h-10 w-10 shrink-0 rounded-lg bg-[#F5F5F7] object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-800">
                        {item.name}
                      </span>
                      <span className="text-xs tabular-nums text-gray-500">
                        +{formatPLN(item.price)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        checked
                          ? "border-violet-600 bg-violet-600 text-white"
                          : "border-gray-300 bg-white",
                      )}
                      aria-hidden
                    >
                      {checked && <Check size={14} strokeWidth={3} />}
                    </span>
                  </label>
                );
              })}
            </div>
          </FormSection>
        )}
      </div>

      {/* Podgląd + zapis */}
      <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
        <div className="rounded-2xl border border-gray-100 p-4">
          <div className="mb-3 text-xs font-medium uppercase tracking-wide text-gray-400">
            Podgląd karty
          </div>
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#F5F5F7]">
            {showPreview ? (
              <img
                src={trimmedUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon size={40} className="text-gray-300" aria-hidden />
            )}
          </div>
          <div className="pt-3">
            {categoryName && (
              <div className="text-xs text-gray-400">{categoryName}</div>
            )}
            <div
              className={cn(
                "line-clamp-2 text-lg font-bold leading-tight",
                name ? "text-gray-900" : "text-gray-300",
              )}
            >
              {name || "Nazwa produktu"}
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-gray-400">
              {description || "Komfort i styl na co dzień."}
            </p>
            <div className="mt-3 text-xl font-bold text-gray-900">
              {minPrice !== null ? (
                <>
                  {prices.length > 1 && (
                    <span className="text-sm font-normal text-gray-500">
                      od{" "}
                    </span>
                  )}
                  {formatPLN(minPrice)}
                </>
              ) : (
                <span className="text-gray-300">— zł</span>
              )}
            </div>
          </div>
        </div>

        <dl className="space-y-2 rounded-2xl bg-gray-50 p-4 text-sm">
          <SummaryRow
            label="Warianty"
            value={pluralizeVariants(variants.length)}
          />
          <SummaryRow label="Łącznie na stanie" value={`${totalStock} szt.`} />
          <SummaryRow
            label="Kolory"
            value={colors.length ? String(colors.length) : "brak"}
          />
          <SummaryRow
            label="Pomieszczenia"
            value={selectedRooms.length ? String(selectedRooms.length) : "brak"}
          />
          <SummaryRow
            label="Dodatki"
            value={
              selectedAdditions.length
                ? `wybrano ${selectedAdditions.length}`
                : "brak"
            }
          />
        </dl>

        <button
          type="submit"
          disabled={isLoading || categories.length === 0}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 font-semibold text-white shadow-sm shadow-violet-600/25 transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="animate-spin" aria-hidden />
              Zapisywanie…
            </>
          ) : isEdit ? (
            "Zapisz zmiany"
          ) : (
            "Dodaj produkt do sklepu"
          )}
        </button>
        <Link
          href="/admin/inventory"
          className="text-center text-sm font-medium text-gray-500 hover:text-gray-800"
        >
          Anuluj
        </Link>
      </aside>
    </form>
  );
};

/* ------------------------------------------------------------------ */

function FormSection({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gray-100 p-4 sm:p-6">
      <div className="mb-5 flex gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">
          {step}
        </span>
        <div>
          <h2 className="font-bold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500">{description}</p>
        </div>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-gray-700">
          {label}
        </label>
        {hint && (
          <span className="text-xs tabular-nums text-gray-400">{hint}</span>
        )}
      </div>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function SuffixInput({
  label,
  suffix,
  min,
  value,
  onChange,
}: {
  label: string;
  suffix: string;
  min: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0">
      <span className="mb-1 block text-xs font-medium text-gray-500 sm:sr-only">
        {label}
      </span>
      <span className="flex h-11 items-center rounded-xl border border-gray-200 bg-white transition focus-within:border-violet-500 focus-within:ring-4 focus-within:ring-violet-500/10">
        <input
          required
          type="number"
          inputMode="numeric"
          min={min}
          step={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="h-full w-full min-w-0 bg-transparent pl-3.5 text-right text-sm tabular-nums text-gray-900 outline-none [appearance:textfield] placeholder:text-gray-400 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="shrink-0 pl-1 pr-3 text-xs text-gray-400">
          {suffix}
        </span>
      </span>
    </label>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-gray-500">{label}</dt>
      <dd className="font-medium tabular-nums text-gray-900">{value}</dd>
    </div>
  );
}
