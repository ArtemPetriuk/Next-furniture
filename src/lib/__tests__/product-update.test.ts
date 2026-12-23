import type { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { productSchema, type ProductFormData } from "../product-schema";
import { ownsEveryId, productUpdateSteps } from "../product-update";

const form: ProductFormData = {
  name: "Kanapa",
  description: "",
  imageUrl: "/images/kanapa.webp",
  categoryId: 1,
  additionallyIds: [],
  filterOptionIds: [1, 7],
  colors: [
    { id: 10, name: "Szary", hex: "#9ca3af" },
    { id: 11, name: "Granatowy", hex: "#1e3a8a" },
    { name: "Beżowy", hex: "#c8b79c" },
  ],
  variants: [{ id: 5, options: "2-osobowa", price: 1899 }],
};

const product = {
  id: 3,
  items: [{ id: 5 }],
  colors: [
    { id: 10, name: "Szary", hex: "#9ca3af" },
    { id: 11, name: "Niebieski", hex: "#1e3a8a" },
    { id: 12, name: "Czarny", hex: "#111827" },
  ],
};

const fakeDb = () => ({
  cartItem: { deleteMany: vi.fn() },
  productItem: { deleteMany: vi.fn(), update: vi.fn() },
  color: { deleteMany: vi.fn(), update: vi.fn() },
  productColorImage: { deleteMany: vi.fn() },
  product: { update: vi.fn() },
});

describe("productSchema", () => {
  it("приймає товар з кольорами й приміщеннями", () => {
    expect(productSchema.safeParse(form).success).toBe(true);
    expect(
      productSchema.safeParse({ ...form, colors: [], filterOptionIds: [] })
        .success,
    ).toBe(true);
  });

  it.each([
    { name: " ", hex: "#ffffff" },
    { name: "Biały", hex: "white" },
    { name: "Biały", hex: "#fff" },
  ])("відхиляє колір %o", (color) => {
    expect(productSchema.safeParse({ ...form, colors: [color] }).success).toBe(
      false,
    );
  });
});

describe("ownsEveryId", () => {
  it("пропускає нові записи й відхиляє чужі id", () => {
    expect(ownsEveryId(product.colors, form.colors)).toBe(true);
    expect(ownsEveryId(product.colors, [{ id: 99 }])).toBe(false);
  });
});

describe("productUpdateSteps", () => {
  it("додає, змінює й видаляє лише відповідні кольори", () => {
    const db = fakeDb();
    productUpdateSteps(
      db as unknown as Prisma.TransactionClient,
      product,
      form,
    );

    // Незмінений колір 10 не чіпаємо
    expect(db.color.update.mock.calls).toEqual([
      [
        {
          where: { id: 11 },
          data: { name: "Granatowy", hex: "#1e3a8a" },
        },
      ],
    ]);
    const { data } = db.product.update.mock.calls[0][0];
    expect(data.colors).toEqual({
      disconnect: [{ id: 12 }],
      create: [{ name: "Beżowy", hex: "#c8b79c" }],
    });
    expect(data.filterOptions).toEqual({ set: [{ id: 1 }, { id: 7 }] });
    // Колір, яким користується інший товар, лишається в базі
    expect(db.color.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [12] }, products: { none: {} } },
    });
    expect(db.productColorImage.deleteMany).toHaveBeenCalledWith({
      where: { productId: 3, colorId: { in: [12] } },
    });
  });

  it("без видалених варіантів і кольорів кошики не змінюються", () => {
    const db = fakeDb();
    productUpdateSteps(db as unknown as Prisma.TransactionClient, product, {
      ...form,
      colors: product.colors,
    });
    expect(db.cartItem.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { productItemId: { in: [] } },
          {
            productItem: { productId: 3 },
            colors: { some: { id: { in: [] } } },
          },
        ],
      },
    });
    expect(db.color.update).not.toHaveBeenCalled();
  });
});
