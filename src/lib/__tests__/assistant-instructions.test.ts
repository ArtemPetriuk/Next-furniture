import { describe, expect, it } from "vitest";
import { ASSISTANT_INSTRUCTIONS } from "@/lib/assistant-instructions";
import { DELIVERY_OPTIONS } from "@/lib/delivery";
import { FAQ_GROUPS } from "@/lib/faq";
import { MONTAGE_PRICE, formatPLN } from "@/lib/order-summary";

describe("ASSISTANT_INSTRUCTIONS", () => {
  it("contain every answer from the FAQ page", () => {
    for (const { a } of FAQ_GROUPS.flatMap((g) => g.questions)) {
      expect(ASSISTANT_INSTRUCTIONS).toContain(a);
    }
  });

  it("use the real delivery and assembly prices", () => {
    for (const price of [
      DELIVERY_OPTIONS.COURIER.price,
      DELIVERY_OPTIONS.CARRY_IN.price,
      MONTAGE_PRICE,
    ]) {
      expect(ASSISTANT_INSTRUCTIONS).toContain(formatPLN(price));
    }
  });

  it("have no unfilled placeholders", () => {
    expect(ASSISTANT_INSTRUCTIONS).not.toMatch(/undefined|\[object|\$\{/);
  });
});
