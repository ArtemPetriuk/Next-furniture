import { create } from "zustand";

/**
 * Чат CopilotKit важить ~600 КБ JS, тому вантажиться не з першою сторінкою,
 * а коли покупець уперше тягнеться до нього (наведення, фокус, натискання).
 */
interface AssistantState {
  /** Код чату вже треба підвантажити і змонтувати */
  mounted: boolean;
  /** Відкрити вікно одразу після завантаження */
  openOnMount: boolean;
  /** Змонтувати чат; open — одразу відкрити вікно */
  mount: (open: boolean) => void;
}

export const useAssistantStore = create<AssistantState>((set) => ({
  mounted: false,
  openOnMount: false,
  mount: (open) =>
    set((state) => ({
      mounted: true,
      openOnMount: state.openOnMount || open,
    })),
}));

/** Почати завантаження коду чату заздалегідь (браузер кешує модуль). */
export const preloadAssistant = () => {
  void import("../CopilotChat");
};
