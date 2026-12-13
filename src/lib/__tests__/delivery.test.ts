import { describe, expect, it } from "vitest";
import {
  deliveryFollowUp,
  deliveryPrice,
  isDeliveryMethod,
} from "@/lib/delivery";

describe("deliveryPrice", () => {
  it("courier costs 99 zł below 2000 zł and is free from 2000 zł", () => {
    expect(deliveryPrice("COURIER", 0)).toBe(99);
    expect(deliveryPrice("COURIER", 1999)).toBe(99);
    expect(deliveryPrice("COURIER", 2000)).toBe(0);
    expect(deliveryPrice("COURIER", 8000)).toBe(0);
  });

  it("carry-in always costs 199 zł, even for large orders", () => {
    expect(deliveryPrice("CARRY_IN", 500)).toBe(199);
    expect(deliveryPrice("CARRY_IN", 10000)).toBe(199);
  });

  it("pickup is free", () => {
    expect(deliveryPrice("PICKUP", 100)).toBe(0);
  });
});

describe("isDeliveryMethod", () => {
  it("accepts only known methods", () => {
    expect(isDeliveryMethod("COURIER")).toBe(true);
    expect(isDeliveryMethod("PICKUP")).toBe(true);
    expect(isDeliveryMethod("courier")).toBe(false);
    expect(isDeliveryMethod("DRONE")).toBe(false);
    expect(isDeliveryMethod(undefined)).toBe(false);
  });
});

describe("deliveryFollowUp", () => {
  it("pickup orders talk about the showroom, not a delivery address", () => {
    const followUp = deliveryFollowUp("PICKUP", false);
    expect(followUp.stepLabel).toBe("Odbiór");
    expect(followUp.addressTitle).toBe("Miejsce odbioru");
  });

  it("mentions the fitter only when montage was ordered", () => {
    const [, withMontage] = deliveryFollowUp("COURIER", true).nextSteps[2];
    const [, withoutMontage] = deliveryFollowUp("COURIER", false).nextSteps[2];
    expect(withMontage).toContain("monter");
    expect(withoutMontage).not.toContain("monter");
  });

  it("old orders without a method fall back to home delivery", () => {
    expect(deliveryFollowUp(null, false).addressTitle).toBe("Adres dostawy");
  });
});
