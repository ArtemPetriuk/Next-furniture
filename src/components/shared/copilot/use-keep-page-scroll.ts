import React from "react";

/**
 * Повертає сторінку туди, де вона була до відкриття чату.
 *
 * На телефоні CopilotKit закріплює body (position: fixed), щоб сайт під чатом
 * не гортався, і браузер при цьому скидає прокрутку на початок. Повертає
 * обробник для `onSetOpen`: він спрацьовує вже після закріплення й після його
 * зняття, тому місце запам'ятовуємо заздалегідь, під час гортання.
 */
export const useKeepPageScroll = () => {
  const lastScroll = React.useRef(0);
  const saved = React.useRef<{ top: number; pathname: string } | null>(null);

  React.useEffect(() => {
    const remember = () => {
      if (document.body.style.position !== "fixed") {
        lastScroll.current = window.scrollY;
      }
    };
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, []);

  return React.useCallback((open: boolean) => {
    const { body } = document;
    if (open) {
      if (body.style.position !== "fixed") return; // десктоп: сторінка не рухалась
      const top = lastScroll.current;
      saved.current = { top, pathname: window.location.pathname };
      // Сторінка не стрибає, поки чат з'являється. CopilotKit прибере це сам
      body.style.top = `-${top}px`;
      return;
    }

    const place = saved.current;
    saved.current = null;
    // З чату перейшли на іншу сторінку — там своя прокрутка
    if (!place || place.pathname !== window.location.pathname) return;
    window.scrollTo({ top: place.top, behavior: "instant" });
  }, []);
};
