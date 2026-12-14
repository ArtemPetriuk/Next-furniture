import { create } from "zustand";

/**
 * Чат CopilotKit важить ~600 КБ JS, тому вантажиться не з першою сторінкою,
 * а коли покупець уперше тягнеться до нього (наведення, фокус, натискання).
 */
interface AssistantState {
  /** Код чату вже треба підвантажити і змонтувати */
  mounted: boolean;
  /** Лічильник прохань відкрити вікно; чат виконує їх, коли готовий */
  openRequests: number;
  /** Змонтувати чат (якщо ще ні) і відкрити вікно, щойно він буде готовий */
  requestOpen: () => void;
  /** Чат не підключився: повертаємо звичайну кнопку, наступне натискання почне спочатку */
  reset: () => void;
}

export const useAssistantStore = create<AssistantState>((set) => ({
  mounted: false,
  openRequests: 0,
  requestOpen: () =>
    set((state) => ({ mounted: true, openRequests: state.openRequests + 1 })),
  reset: () => set({ mounted: false, openRequests: 0 }),
}));

/** Почати завантаження коду чату заздалегідь (браузер кешує модуль). */
export const preloadAssistant = () => {
  void import("../CopilotChat");
};
