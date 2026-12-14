import { describe, expect, it } from "vitest";
import {
  MAX_CHAT_ORDERS,
  selectOrders,
  toAiOrder,
  type AssistantOrder,
} from "@/lib/assistant-orders";
import type { DeliveryMethod } from "@/lib/delivery";
import { buildOrderSnapshot } from "@/lib/order-summary";
import { cartLine } from "./fixtures";

const makeOrder = (
  id: number,
  overrides: Partial<AssistantOrder> = {},
  delivery: DeliveryMethod = "COURIER",
) => {
  const { items, totalAmount } = buildOrderSnapshot(
    [cartLine({ id: 1, name: "Sofa", price: 800, quantity: 2 })],
    { montage: false, delivery },
  );
  return {
    id,
    status: "SUCCEEDED",
    createdAt: "2026-12-01T10:00:00Z",
    deliveredAt: null,
    items,
    totalAmount,
    returns: [],
    ...overrides,
  } as AssistantOrder;
};

const makeReturn = (
  overrides: Partial<AssistantOrder["returns"][number]> = {},
) => ({
  id: 7,
  status: "REQUESTED" as const,
  amount: 800,
  items: [{ lineIndex: 0, name: "Sofa", unitPrice: 800, quantity: 1 }],
  adminNote: null,
  createdAt: "2026-12-06T10:00:00Z",
  ...overrides,
});

const delivered = {
  status: "DELIVERED",
  deliveredAt: "2026-12-05T10:00:00Z",
} as const;

describe("selectOrders", () => {
  const orders = [5, 4, 3, 2, 1].map((id) =>
    makeOrder(id, id === 1 ? { ...delivered, returns: [makeReturn()] } : {}),
  );

  it("shows only the newest orders and counts the rest", () => {
    const { shown, hidden } = selectOrders(orders);
    expect(shown.map((o) => o.id)).toEqual([5, 4, 3]);
    expect(shown).toHaveLength(MAX_CHAT_ORDERS);
    expect(hidden).toBe(2);
  });

  it("finds an order by number, also an old one", () => {
    expect(selectOrders(orders, { orderId: 2 }).shown.map((o) => o.id)).toEqual([2]);
    expect(selectOrders(orders, { orderId: 99 }).shown).toEqual([]);
  });

  it("finds orders with returns, also old ones", () => {
    expect(
      selectOrders(orders, { onlyReturns: true }).shown.map((o) => o.id),
    ).toEqual([1]);
  });
});

describe("toAiOrder", () => {
  const now = new Date("2026-12-10T10:00:00Z");

  it("explains a paid order without promising a date", () => {
    const order = toAiOrder(makeOrder(5), now);
    expect(order.status).toBe("Opłacone");
    expect(order.statusMeaning).toContain("2–4 dni robocze");
    expect(order.products).toEqual(["2 × Sofa, Standard"]);
    expect(order.returnOption).toBeUndefined();
  });

  it("does not mention a courier for a showroom pickup", () => {
    const { statusMeaning } = toAiOrder(makeOrder(5, {}, "PICKUP"), now);
    expect(statusMeaning).toContain("pickup");
    expect(statusMeaning).not.toContain("delivery day");
  });

  it("gives the last day for a return, then says it has passed", () => {
    const order = makeOrder(5, delivered);
    expect(toAiOrder(order, now).returnOption).toContain("until 19 grudnia 2026");
    expect(
      toAiOrder(order, new Date("2026-12-25T10:00:00Z")).returnOption,
    ).toContain("ended on 19 grudnia 2026");
  });

  it("does not offer a return when everything is already being returned", () => {
    const order = makeOrder(5, {
      ...delivered,
      returns: [
        makeReturn({
          items: [{ lineIndex: 0, name: "Sofa", unitPrice: 800, quantity: 2 }],
        }),
      ],
    });
    expect(toAiOrder(order, now).returnOption).toContain("already in a return");
  });

  it("passes on the reason of a rejected return", () => {
    const order = makeOrder(5, {
      ...delivered,
      returns: [makeReturn({ status: "REJECTED", adminNote: "Ślady użycia" })],
    });
    expect(toAiOrder(order, now).returns[0]).toMatchObject({
      returnId: 7,
      status: "Odrzucony",
      products: ["1 × Sofa"],
    });
    expect(toAiOrder(order, now).returns[0].statusMeaning).toContain("Ślady użycia");
  });

  it("keeps personal data of the customer away from the model", () => {
    const fromApi = {
      ...makeOrder(5),
      fullName: "Jan Testowy",
      email: "jan@example.com",
      phone: "600100200",
      address: "ul. Prywatna 1",
      comment: "kod do bramy 1234",
      token: "secret-token",
      paymentId: "cs_test_1",
    };
    const sent = JSON.stringify(toAiOrder(fromApi, now));
    for (const secret of [
      "Jan",
      "example.com",
      "600100200",
      "Prywatna",
      "1234",
      "secret-token",
      "cs_test",
    ]) {
      expect(sent).not.toContain(secret);
    }
  });
});
