import { randomUUID } from "crypto";
import {
  CopilotRuntime,
  copilotRuntimeNextJSAppRouterEndpoint,
} from "@copilotkit/runtime";
import { BuiltInAgent } from "@copilotkit/runtime/v2";
import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_INSTRUCTIONS } from "@/lib/assistant-instructions";
import { MAX_BODY_CHARS, limitRunInput } from "@/lib/assistant-limits";
import { createRateLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MODEL = "openai/gpt-4o";
/** Відповіді короткі (картки показують решту); запас — на таблицю порівняння */
const MAX_OUTPUT_TOKENS = 1000;

/**
 * Рахуємо запуски моделі, а не повідомлення: одне питання — це зазвичай
 * 2–3 запуски (пошук → відповідь), тож 30 за хвилину — близько 10 питань.
 */
const checkRate = createRateLimiter([
  { limit: 30, windowMs: 60_000 },
  { limit: 300, windowMs: 60 * 60_000 },
]);

/** Службові виклики CopilotKit, які не звертаються до моделі */
const FREE_METHODS = new Set(["info", "agent/connect", "agent/stop"]);

// Обробник створюємо ліниво — під час першого запиту, а не під час імпорту
// модуля: ключа OpenAI може не бути в середовищі збірки.
type Handler = (req: Request) => Response | Promise<Response>;
let cachedHandler: Handler | null = null;

function createHandler(apiKey: string): Handler {
  const { handleRequest } = copilotRuntimeNextJSAppRouterEndpoint({
    runtime: new CopilotRuntime({
      agents: {
        default: new BuiltInAgent({
          model: MODEL,
          apiKey,
          prompt: ASSISTANT_INSTRUCTIONS,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        }),
      },
    }),
    endpoint: "/api/copilotkit",
  });
  return handleRequest;
}

// Vercel сам записує ці заголовки, тож клієнт не може їх підробити
const clientIp = (req: NextRequest) =>
  req.headers.get("x-real-ip") ??
  req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
  "local";

const badRequest = (message: string) =>
  NextResponse.json({ message }, { status: 400 });

/**
 * Відмова у вигляді звичайної репліки бота (потік подій AG-UI). На код 429
 * чат нічого не показує, і покупець не зрозумів би, чому бот мовчить.
 */
function botReply(
  input: { threadId?: unknown; runId?: unknown } | undefined,
  text: string,
) {
  const run = {
    threadId: String(input?.threadId ?? randomUUID()),
    runId: String(input?.runId ?? randomUUID()),
  };
  const messageId = randomUUID();
  const events = [
    { type: "RUN_STARTED", ...run },
    { type: "TEXT_MESSAGE_START", messageId, role: "assistant" },
    { type: "TEXT_MESSAGE_CONTENT", messageId, delta: text },
    { type: "TEXT_MESSAGE_END", messageId },
    { type: "RUN_FINISHED", ...run },
  ];
  return new Response(
    events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    },
  );
}

const waitText = (ms: number) => {
  const minutes = Math.ceil(ms / 60_000);
  return minutes <= 1 ? "za minutę" : `za ${minutes} min`;
};

const TOO_LONG_REPLY =
  "Ta rozmowa zrobiła się dla mnie za długa. Odśwież stronę, a zaczniemy od nowa — Twój koszyk zostanie bez zmian.";

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("[COPILOTKIT] OPENAI_API_KEY is not set.");
    return NextResponse.json(
      { message: "AI assistant is not configured (missing OPENAI_API_KEY)." },
      { status: 500 },
    );
  }

  const text = await req.text();
  let payload: any;
  try {
    payload = JSON.parse(text);
  } catch {
    return badRequest("Invalid JSON");
  }

  let body = text;
  if (!FREE_METHODS.has(payload?.method)) {
    const rate = checkRate(clientIp(req));
    if (!rate.ok) {
      return botReply(
        payload?.body,
        `Dostaję teraz bardzo dużo wiadomości 🙂 Napisz do mnie ponownie ${waitText(rate.retryAfterMs)}.`,
      );
    }

    if (!Array.isArray(payload?.body?.messages)) {
      return badRequest("Missing messages");
    }
    const input =
      text.length <= MAX_BODY_CHARS ? limitRunInput(payload.body) : null;
    if (!input) return botReply(payload.body, TOO_LONG_REPLY);
    body = JSON.stringify({ ...payload, body: input });
  }

  const headers = new Headers(req.headers);
  headers.delete("content-length");

  cachedHandler ??= createHandler(apiKey);
  return cachedHandler(
    new Request(req.url, {
      method: "POST",
      headers,
      body,
      signal: req.signal,
    }),
  );
}
