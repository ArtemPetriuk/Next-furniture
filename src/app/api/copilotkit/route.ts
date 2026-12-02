import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNextJSAppRouterEndpoint,
} from "@copilotkit/runtime";
import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Клієнт і обробник створюємо ліниво — під час першого запиту, а не під час
// імпорту модуля. Інакше `next build` (Vercel) падає на етапі
// "Collecting page data", якщо OPENAI_API_KEY не задано в середовищі збірки.
type Handler = (req: NextRequest) => Promise<Response>;
let cachedHandler: Handler | null = null;

function createHandler(apiKey: string): Handler {
  const openai = new OpenAI({ apiKey });

  const originalCreate = openai.chat.completions.create.bind(
    openai.chat.completions,
  );

  // @ts-ignore
  openai.chat.completions.create = async (params: any, options?: any) => {
    const cleanParams = { ...params };
    cleanParams.model = "gpt-4o";

    const messages: any[] = Array.isArray(cleanParams.messages)
      ? cleanParams.messages
      : [];

    const validMessages = messages
      .map((m: any) => {
        if (!m?.role) return null;
        if (Array.isArray(m.content)) {
          const text = m.content
            .filter((c: any) => c?.type === "text")
            .map((c: any) => c.text ?? "")
            .join("");
          return text ? { role: m.role, content: text } : null;
        }
        if (typeof m.content === "string" && m.content.trim()) {
          return { role: m.role, content: m.content };
        }
        return null;
      })
      .filter(Boolean);

    cleanParams.messages =
      validMessages.length > 0
        ? validMessages
        : [{ role: "user", content: "Cześć!" }];

    delete cleanParams.agentId;
    delete cleanParams.threadId;
    delete cleanParams.method;
    delete cleanParams.body;
    delete cleanParams.params;

    return originalCreate(cleanParams, options);
  };

  const { handleRequest } = copilotRuntimeNextJSAppRouterEndpoint({
    runtime: new CopilotRuntime(),
    serviceAdapter: new OpenAIAdapter({ openai: openai as any }),
    endpoint: "/api/copilotkit",
  });

  return handleRequest as Handler;
}

async function handle(req: NextRequest) {
  if (!cachedHandler) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error("[COPILOTKIT] OPENAI_API_KEY is not set.");
      return NextResponse.json(
        { message: "AI assistant is not configured (missing OPENAI_API_KEY)." },
        { status: 500 },
      );
    }
    cachedHandler = createHandler(apiKey);
  }
  return cachedHandler(req);
}

export const POST = handle;
export const GET = handle;
