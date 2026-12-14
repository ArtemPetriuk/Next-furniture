/**
 * Скільки тексту сервер передає моделі. Чат щоразу надсилає всю розмову разом
 * із результатами пошуку, тож без обрізання кожна відповідь коштувала б дорожче
 * за попередню, а чужий скрипт міг би слати мегабайти на наш ключ OpenAI.
 */
export const MAX_BODY_CHARS = 1_000_000;
export const MAX_USER_MESSAGE_CHARS = 2_000;
export const MAX_TOOL_RESULT_CHARS = 40_000;
/** Попередні репліки, які модель пам'ятає, крім поточної (~15–20 тис. токенів) */
export const HISTORY_CHARS = 60_000;
/** Найбільший запит до моделі разом з описами дій і контекстом сторінки */
export const MAX_INPUT_CHARS = 200_000;

type Message = { role?: unknown; content?: unknown; [key: string]: unknown };

const size = (value: unknown) => JSON.stringify(value)?.length ?? 0;

/** Лише текст: вкладень чат не має, а картинка від стороннього коштувала б дорого */
const textOf = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) =>
      part?.type === "text" && typeof part.text === "string" ? part.text : "",
    )
    .join("");
};

const normalize = (message: Message): Message | null => {
  switch (message?.role) {
    case "user":
      return {
        ...message,
        content: textOf(message.content).slice(0, MAX_USER_MESSAGE_CHARS),
      };
    case "tool":
      return {
        ...message,
        content: textOf(message.content).slice(0, MAX_TOOL_RESULT_CHARS),
      };
    case "assistant":
      return message;
    default:
      return null; // system / developer з браузера: інструкції є лише на сервері
  }
};

/**
 * Обрізає вхід агента (RunAgentInput). Історію відкидає цілими ходами
 * «питання користувача + все до наступного питання»: результат дії без її
 * виклику OpenAI відхиляє. Поточний хід лишається завжди.
 * null — запит некоректний або завеликий навіть без історії.
 */
export function limitRunInput<T>(input: T): T | null {
  const raw = (input as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw)) return null;

  const turns: Message[][] = [];
  for (const item of raw) {
    const message = normalize(item);
    if (!message) continue;
    if (message.role === "user" || turns.length === 0) turns.push([message]);
    else turns[turns.length - 1].push(message);
  }
  if (turns.length === 0) return null;

  let kept = turns[turns.length - 1];
  let history = 0;
  for (let i = turns.length - 2; i >= 0; i--) {
    history += size(turns[i]);
    if (history > HISTORY_CHARS) break;
    kept = [...turns[i], ...kept];
  }

  const limited = { ...input, messages: kept };
  return size(limited) > MAX_INPUT_CHARS ? null : limited;
}
