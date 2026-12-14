import React from "react";

/** Дрібні помічники для анімацій моделей (кадр за кадром у useFrame). */

/**
 * Коли (performance.now(), мс) востаннє змінився стан, від якого йдуть затримки
 * «по черзі». Поки змін не було — «давно», тож при завантаженні нічого не
 * програється. `from` — стан до появи моделі: додаток, вибраний ще до неї,
 * має з'явитися з анімацією.
 */
export const useChangedAt = (value: boolean, from = value) => {
  const changedAt = React.useRef(-1e9);
  const prev = React.useRef(from);
  React.useLayoutEffect(() => {
    if (prev.current !== value) changedAt.current = performance.now();
    prev.current = value;
  }, [value]);
  return changedAt;
};

/** Пружина: значення тягнеться до цілі з легким перескоком. */
export const spring = (
  s: { x: number; v: number },
  goal: number,
  delta: number,
  k = 120,
  damp = 14,
) => {
  s.v += ((goal - s.x) * k - s.v * damp) * delta;
  s.x += s.v * delta;
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Плавний вхід і вихід (smoothstep) на відрізку 0..1. */
export const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Значення рівномірно рухається до цілі зі швидкістю `rate` за секунду. */
export const approach = (x: number, goal: number, rate: number) =>
  x < goal ? Math.min(goal, x + rate) : Math.max(goal, x - rate);
