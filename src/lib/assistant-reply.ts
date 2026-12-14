import { randomUUID } from "crypto";
import { STORE } from "./store-info";

/**
 * Репліки бота, які пише сам сервер, а не модель (потік подій AG-UI). Чат не
 * показує ні HTTP-помилок, ні події RUN_ERROR, і без такої репліки покупець
 * не зрозумів би, чому бот мовчить.
 */

type AgentEvent = { type: string; [key: string]: unknown };
type RunIds = { threadId: string; runId: string };

export const FAILURE_REPLY =
  "Przepraszam, mam teraz problem techniczny i nie mogę odpowiedzieć 😔 " +
  `Spróbuj ponownie za chwilę albo skontaktuj się z nami: ${STORE.email}, ${STORE.phone}.`;

const encodeEvent = (event: AgentEvent) => `data: ${JSON.stringify(event)}\n\n`;

const runIds = (
  input: { threadId?: unknown; runId?: unknown } | undefined,
): RunIds => ({
  threadId: String(input?.threadId ?? randomUUID()),
  runId: String(input?.runId ?? randomUUID()),
});

const textEvents = (text: string): AgentEvent[] => {
  const messageId = randomUUID();
  return [
    { type: "TEXT_MESSAGE_START", messageId, role: "assistant" },
    { type: "TEXT_MESSAGE_CONTENT", messageId, delta: text },
    { type: "TEXT_MESSAGE_END", messageId },
  ];
};

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
};

/** Відповідь з однієї репліки бота, без звернення до моделі. */
export function botReply(
  input: { threadId?: unknown; runId?: unknown } | undefined,
  text: string,
) {
  const run = runIds(input);
  const events = [
    { type: "RUN_STARTED", ...run },
    ...textEvents(text),
    { type: "RUN_FINISHED", ...run },
  ];
  return new Response(events.map(encodeEvent).join(""), {
    headers: SSE_HEADERS,
  });
}

/**
 * Пропускає потік агента без змін, а якщо запуск упав (подія RUN_ERROR, обрив
 * потоку), закінчує його вибаченням бота. Дії, які модель встигла
 * викликати в цьому запуску, отримують результат «перервано»: без нього чат
 * виконав би їх, навіть якщо аргументи дійшли не повністю.
 *
 * CopilotKit пише в потік рядки, а не байти, тож приймаємо обидва види.
 */
export function withFailureReply(
  stream: ReadableStream<Uint8Array | string>,
  input: { threadId?: unknown; runId?: unknown } | undefined,
  onFailure: (reason: string) => void,
): ReadableStream<Uint8Array> {
  const run = runIds(input);
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  let buffer = "";
  let started = false;
  let finished = false;
  const openMessages = new Set<string>();
  /** id виклику → чи дійшли його аргументи до кінця */
  const toolCalls = new Map<string, boolean>();

  const track = (event: AgentEvent) => {
    const messageId = String(event.messageId);
    const toolCallId = String(event.toolCallId);
    switch (event.type) {
      case "RUN_STARTED":
        started = true;
        break;
      case "RUN_FINISHED":
        finished = true;
        break;
      case "TEXT_MESSAGE_START":
        openMessages.add(messageId);
        break;
      case "TEXT_MESSAGE_END":
        openMessages.delete(messageId);
        break;
      case "TOOL_CALL_START":
        toolCalls.set(toolCallId, false);
        break;
      case "TOOL_CALL_END":
        toolCalls.set(toolCallId, true);
        break;
      case "TOOL_CALL_RESULT":
        toolCalls.delete(toolCallId);
        break;
    }
  };

  const failureEvents = (): AgentEvent[] => [
    ...(started ? [] : [{ type: "RUN_STARTED", ...run }]),
    ...Array.from(openMessages, (messageId) => ({
      type: "TEXT_MESSAGE_END",
      messageId,
    })),
    ...Array.from(toolCalls).flatMap(([toolCallId, ended]) => [
      ...(ended ? [] : [{ type: "TOOL_CALL_END", toolCallId }]),
      {
        type: "TOOL_CALL_RESULT",
        messageId: randomUUID(),
        toolCallId,
        role: "tool",
        content: "ERROR: The run was interrupted, this action was NOT performed.",
      },
    ]),
    ...textEvents(FAILURE_REPLY),
    { type: "RUN_FINISHED", ...run },
  ];

  const fail = (reason: string) => {
    finished = true;
    onFailure(reason);
    return failureEvents().map(encodeEvent).join("");
  };

  /** Обробляє готові блоки «data: …\n\n» і повертає те, що піде в чат */
  const processBuffer = () => {
    let output = "";
    let end: number;
    while (!finished && (end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end + 2);
      buffer = buffer.slice(end + 2);

      const event = parseEvent(block);
      if (event?.type === "RUN_ERROR") {
        return output + fail(String(event.message ?? "RUN_ERROR"));
      }
      if (event) track(event);
      output += block;
    }
    return output;
  };

  return new ReadableStream({
    async pull(controller) {
      let output = "";
      let ended = false;
      try {
        // Потік дочитуємо до кінця й після RUN_FINISHED: доки запуск на сервері
        // не завершився, CopilotKit не приймає наступного питання
        while (!output && !ended) {
          const { done, value } = await reader.read();
          ended = done;
          if (typeof value === "string") buffer += value;
          else buffer += decoder.decode(value, { stream: !done });
          output = processBuffer();
        }
        if (ended && !finished) output += fail("stream ended without a result");
      } catch (error) {
        ended = true;
        if (!finished) {
          output += fail(error instanceof Error ? error.message : String(error));
        }
      }

      if (output) controller.enqueue(encoder.encode(output));
      if (ended) controller.close();
    },
    cancel: (reason) => reader.cancel(reason),
  });
}

function parseEvent(block: string): AgentEvent | null {
  const data = block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5))
    .join("\n");
  try {
    return JSON.parse(data);
  } catch {
    return null; // коментар або службовий рядок SSE
  }
}
