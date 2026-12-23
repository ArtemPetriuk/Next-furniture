import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Where = { id: number; cart?: { token: string } };

const { items, prisma } = vi.hoisted(() => {
  const items = [
    { id: 1, cartId: 10, token: "mine", quantity: 1 },
    { id: 2, cartId: 20, token: "someone-else", quantity: 1 },
  ];
  return {
    items,
    prisma: {
      cartItem: {
        // Як у базі: умова по кошику діє, лише якщо маршрут її передав
        findFirst: vi.fn(async ({ where }: { where: Where }) => {
          const item = items.find(
            (i) =>
              i.id === where.id &&
              (!where.cart || i.token === where.cart.token),
          );
          return item
            ? {
                ...item,
                productItemId: 5,
                productItem: { stock: 10, product: { name: "Kanapa" } },
              }
            : null;
        }),
        aggregate: vi.fn(async () => ({ _sum: { quantity: 0 } })),
        update: vi.fn(),
        delete: vi.fn(),
      },
    },
  };
});

vi.mock("@prisma/prisma-client", () => ({ default: prisma }));
vi.mock("@/lib/update-cart-total-amount", () => ({
  updateCartTotalAmount: vi.fn(async (token: string) => ({ token, items })),
}));

import { DELETE, PATCH } from "@/app/api/cart/[id]/route";

const call = (method: "PATCH" | "DELETE", id: number, token?: string) => {
  const req = new NextRequest(`http://localhost/api/cart/${id}`, {
    method,
    headers: token ? { cookie: `cartToken=${token}` } : {},
    body: method === "PATCH" ? JSON.stringify({ quantity: 3 }) : undefined,
  });
  const context = { params: { id: String(id) } };
  return method === "PATCH" ? PATCH(req, context) : DELETE(req, context);
};

const write = { PATCH: prisma.cartItem.update, DELETE: prisma.cartItem.delete };

describe.each(["PATCH", "DELETE"] as const)("%s /api/cart/[id]", (method) => {
  beforeEach(() => vi.clearAllMocks());

  it("змінює позицію з власного кошика", async () => {
    const res = await call(method, 1, "mine");
    expect(res.status).toBe(200);
    expect(write[method]).toHaveBeenCalledOnce();
  });

  it("не чіпає позицію з чужого кошика", async () => {
    const res = await call(method, 2, "mine");
    expect(res.status).toBe(404);
    expect(write[method]).not.toHaveBeenCalled();
  });

  it("на чужу й неіснуючу позицію відповідає однаково", async () => {
    const foreign = await call(method, 2, "mine");
    const missing = await call(method, 999, "mine");
    expect(missing.status).toBe(foreign.status);
    expect(await missing.json()).toEqual(await foreign.json());
  });

  it("без cookie нічого не змінює", async () => {
    const res = await call(method, 1);
    expect(res.status).toBe(404);
    expect(write[method]).not.toHaveBeenCalled();
  });
});
