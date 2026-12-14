type Message = { role?: unknown; content?: unknown };

/** Для визначення мови вистачить початку повідомлення */
const QUOTE_CHARS = 300;

/**
 * Результати дій — це великі польські дані, і після них модель часто
 * відповідає польською, навіть коли питали англійською чи українською. Тому
 * нагадуємо мову одразу після останнього результату, перед самою відповіддю.
 * Лише для моделі: у вікно чату цей текст не потрапляє.
 */
export function withLanguageReminder<T>(input: T): T {
  const messages = (input as { messages?: Message[] } | null)?.messages;
  const last = messages?.[messages.length - 1];
  if (!messages || last?.role !== "tool") return input;

  const question = [...messages].reverse().find((m) => m.role === "user");
  if (typeof question?.content !== "string" || !question.content.trim()) {
    return input;
  }

  const quote = JSON.stringify(question.content.slice(0, QUOTE_CHARS));
  const reminder = {
    ...last,
    content: `${last.content}\n\nREPLY LANGUAGE: write the reply in the language of this customer message: ${quote}. Keep only product, variant and color names in Polish.`,
  };
  return { ...input, messages: [...messages.slice(0, -1), reminder] };
}
