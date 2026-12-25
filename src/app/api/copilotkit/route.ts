import {
  CopilotRuntime,
  copilotRuntimeNextJSAppRouterEndpoint,
} from "@copilotkit/runtime";
import { BuiltInAgent } from "@copilotkit/runtime/v2";
import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_INSTRUCTIONS } from "@/lib/assistant-instructions";
import { withLanguageReminder } from "@/lib/assistant-language";
import { MAX_BODY_CHARS, limitRunInput } from "@/lib/assistant-limits";
import {
  FAILURE_REPLY,
  botReply,
  withFailureReply,
} from "@/lib/assistant-reply";
import { createRateLimiter } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MODEL = "openai/gpt-6-luna";
/**
 * Міркування моделі входять у MAX_OUTPUT_TOKENS, тож тримаємо їх короткими:
 * інакше на саму відповідь могло б не лишитися місця.
 */
const REASONING_EFFORT = "low";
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
          providerOptions: { openai: { reasoningEffort: REASONING_EFFORT } },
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
  const usesModel = !FREE_METHODS.has(payload?.method);
  if (usesModel) {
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
    body = JSON.stringify({ ...payload, body: withLanguageReminder(input) });
  }

  const headers = new Headers(req.headers);
  headers.delete("content-length");

  const request = new Request(req.url, {
    method: "POST",
    headers,
    body,
    signal: req.signal,
  });

  cachedHandler ??= createHandler(apiKey);
  if (!usesModel) return cachedHandler(request);

  // OpenAI недоступний, закінчились кошти тощо: причина — у логах сервера,
  // а покупець бачить вибачення й контакт магазину
  const logFailure = (reason: string) =>
    console.error("[COPILOTKIT] Assistant run failed:", reason);
  try {
    const response = await cachedHandler(request);
    if (!response.ok || !response.body) {
      logFailure(`${response.status} ${await response.text()}`);
      return botReply(payload.body, FAILURE_REPLY);
    }
    return new Response(
      withFailureReply(response.body, payload.body, logFailure),
      { status: response.status, headers: response.headers },
    );
  } catch (error) {
    logFailure(error instanceof Error ? error.message : String(error));
    return botReply(payload.body, FAILURE_REPLY);
  }
}
