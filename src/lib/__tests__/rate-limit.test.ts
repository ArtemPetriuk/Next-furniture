import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/rate-limit";

const MINUTE = 60_000;

describe("createRateLimiter", () => {
  it("blocks requests over the limit and says how long to wait", () => {
    const check = createRateLimiter([{ limit: 2, windowMs: MINUTE }]);
    expect(check("ip", 0)).toEqual({ ok: true });
    expect(check("ip", 10_000)).toEqual({ ok: true });
    expect(check("ip", 20_000)).toEqual({ ok: false, retryAfterMs: 40_000 });
  });

  it("lets requests through again once the oldest leaves the window", () => {
    const check = createRateLimiter([{ limit: 2, windowMs: MINUTE }]);
    check("ip", 0);
    check("ip", 10_000);
    expect(check("ip", MINUTE)).toEqual({ ok: true });
    expect(check("ip", MINUTE + 1)).toMatchObject({ ok: false });
  });

  it("does not count refused requests", () => {
    const check = createRateLimiter([{ limit: 1, windowMs: MINUTE }]);
    check("ip", 0);
    for (let t = 1; t < MINUTE; t += 1000) check("ip", t);
    expect(check("ip", MINUTE)).toEqual({ ok: true });
  });

  it("counts every visitor separately", () => {
    const check = createRateLimiter([{ limit: 1, windowMs: MINUTE }]);
    check("a", 0);
    expect(check("b", 0)).toEqual({ ok: true });
  });

  it("applies the long window even when the short one is free", () => {
    const check = createRateLimiter([
      { limit: 2, windowMs: MINUTE },
      { limit: 3, windowMs: 60 * MINUTE },
    ]);
    for (const t of [0, 2 * MINUTE, 4 * MINUTE]) check("ip", t);
    expect(check("ip", 6 * MINUTE)).toEqual({
      ok: false,
      retryAfterMs: 54 * MINUTE,
    });
  });
});
