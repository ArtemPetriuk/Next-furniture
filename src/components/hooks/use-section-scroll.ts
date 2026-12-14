import React from "react";

interface Section {
  id: number;
  /** Збігається з id секції на сторінці (див. ProductsGroupList) */
  name: string;
}

/** Проміжок між закріпленою панеллю і заголовком секції */
const GAP = 16;
/** Запас на заокруглення, коли визначаємо активну секцію */
const TOLERANCE = 8;
/**
 * «Wszystkie» зупиняється трохи вище: каталог може починатися одразу з першої
 * секції, а вона тут ще не має стати активною.
 */
const START_GAP = GAP + 24;
/** Стільки без подій scroll — прокрутка закінчилась */
const SCROLL_IDLE_MS = 200;

/**
 * Прокрутка до секцій каталогу й відстеження тієї, що зараз на екрані.
 * `stickyBar` закриває верх сторінки, тож секції зупиняються під нею.
 * `enabled()` — чи видно зараз рядок кнопок (на десктопі він схований).
 */
export const useSectionScroll = (
  sections: Section[],
  stickyBar: HTMLElement | null,
  enabled: () => boolean,
) => {
  const [activeId, setActiveId] = React.useState<number | null>(null);
  // Поки їдемо до вибраної секції, проміжні не підсвічуємо
  const idleTimer = React.useRef<number | null>(null);

  const enabledRef = React.useRef(enabled);
  enabledRef.current = enabled;

  const update = React.useCallback(() => {
    if (!enabledRef.current()) return;
    const line = (stickyBar?.offsetHeight ?? 0) + GAP + TOLERANCE;
    let current: number | null = null;
    for (const { id, name } of sections) {
      const el = document.getElementById(name);
      if (el && el.getBoundingClientRect().top <= line) current = id;
    }
    setActiveId(current);
  }, [sections, stickyBar]);

  const waitForIdle = React.useCallback(() => {
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      idleTimer.current = null;
      // Остання секція може не доїхати до верху: сторінка скінчилась раніше
      const atBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      if (!atBottom) update();
    }, SCROLL_IDLE_MS);
  }, [update]);

  React.useEffect(() => {
    const onScroll = () =>
      idleTimer.current === null ? update() : waitForIdle();

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [update, waitForIdle]);

  React.useEffect(
    () => () => {
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    },
    [],
  );

  /** null — початок каталогу */
  const scrollToSection = (section: Section | null) => {
    const el = document.getElementById(section?.name ?? "katalog");
    if (!el) return;
    setActiveId(section?.id ?? null);
    waitForIdle();
    // Плавність — з globals.css (там же враховано prefers-reduced-motion)
    window.scrollTo({
      top:
        el.getBoundingClientRect().top +
        window.scrollY -
        (stickyBar?.offsetHeight ?? 0) -
        (section ? GAP : START_GAP),
    });
  };

  return { activeId, scrollToSection };
};
