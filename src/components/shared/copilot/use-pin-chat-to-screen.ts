import React from "react";

/** Нижче цієї ширини CopilotKit показує чат на весь екран */
const FULLSCREEN_BELOW = 640;
/** Скільки стежимо за екраном після події: клавіатура виїжджає плавно */
const FOLLOW_MS = 1000;

/**
 * Тримає повноекранний чат рівно на видимій частині екрана.
 *
 * Коли на iPhone відкривається клавіатура, Safari зменшує видиму частину і
 * зсуває її вниз, до поля вводу. CopilotKit підлаштовує вікно лише на подію
 * `resize`, коли зсуву ще немає, тож чат лишався вгорі за межами екрана.
 */
export const usePinChatToScreen = () => {
  React.useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    let frame = 0;
    let followUntil = 0;

    const pin = () => {
      if (window.innerWidth >= FULLSCREEN_BELOW) return;
      const chat = document.querySelector<HTMLElement>(
        ".copilotKitPopup .copilotKitWindow.open",
      );
      if (!chat) return;
      chat.style.top = `${viewport.offsetTop}px`;
      chat.style.left = `${viewport.offsetLeft}px`;
      chat.style.height = `${viewport.height}px`;
    };

    const tick = () => {
      pin();
      frame = performance.now() < followUntil ? requestAnimationFrame(tick) : 0;
    };
    const follow = () => {
      followUntil = performance.now() + FOLLOW_MS;
      if (!frame) tick();
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".copilotKitWindow")) {
        follow();
      }
    };

    viewport.addEventListener("resize", follow);
    viewport.addEventListener("scroll", follow);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", follow);
      viewport.removeEventListener("scroll", follow);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
    };
  }, []);
};
