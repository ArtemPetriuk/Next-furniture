export type RateWindow = { limit: number; windowMs: number };
export type RateResult = { ok: true } | { ok: false; retryAfterMs: number };

/** Скільки ключів тримаємо, перш ніж прибрати застарілі */
const CLEANUP_THRESHOLD = 1000;

/**
 * Ліміт запитів «не більше N за останні X мс», кілька вікон одночасно.
 * Лічильники живуть у пам'яті процесу: на Vercel кожен інстанс рахує окремо,
 * тож це захист від зловживань, а не точна квота.
 */
export function createRateLimiter(windows: RateWindow[]) {
  const longest = Math.max(...windows.map((w) => w.windowMs));
  const hits = new Map<string, number[]>();

  return (key: string, now = Date.now()): RateResult => {
    if (hits.size > CLEANUP_THRESHOLD) {
      hits.forEach((times, k) => {
        if (now - times[times.length - 1] >= longest) hits.delete(k);
      });
    }

    const recent = (hits.get(key) ?? []).filter((t) => now - t < longest);

    let retryAfterMs = 0;
    for (const { limit, windowMs } of windows) {
      const inWindow = recent.filter((t) => now - t < windowMs);
      if (inWindow.length < limit) continue;
      // Місце з'явиться, коли з вікна вийде цей запит
      const blocking = inWindow[inWindow.length - limit];
      retryAfterMs = Math.max(retryAfterMs, blocking + windowMs - now);
    }
    if (retryAfterMs > 0) return { ok: false, retryAfterMs };

    recent.push(now);
    hits.set(key, recent);
    return { ok: true };
  };
}
