import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNextJSAppRouterEndpoint,
} from "@copilotkit/runtime";
import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) throw new Error("OPENAI_API_KEY is not set.");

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

export const POST = handleRequest;
export const GET = handleRequest;
