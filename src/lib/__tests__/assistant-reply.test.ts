import { describe, expect, it, vi } from "vitest";
import { FAILURE_REPLY, botReply, withFailureReply } from "@/lib/assistant-reply";
import { STORE } from "@/lib/store-info";

type Event = { type: string; [key: string]: unknown };

const run = { threadId: "t1", runId: "r1" };
const encode = (events: Event[]) =>
  events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
const decode = (text: string): Event[] =>
  text
    .split("\n\n")
    .filter(Boolean)
    .map((block) => JSON.parse(block.slice("data: ".length)));

/** Потік агента, порізаний на шматки по size байтів (як у мережі) */
const streamOf = (text: string, { size = 7, error }: { size?: number; error?: Error } = {}) => {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset < bytes.length) {
        controller.enqueue(bytes.slice(offset, (offset += size)));
      } else if (error) controller.error(error);
      else controller.close();
    },
  });
};

const pass = async (events: Event[], error?: Error) => {
  const onFailure = vi.fn();
  const text = await new Response(
    withFailureReply(streamOf(encode(events), { error }), run, onFailure),
  ).text();
  return { text, events: decode(text), onFailure };
};

const textOf = (events: Event[]) =>
  events
    .filter((e) => e.type.startsWith("TEXT_MESSAGE_C"))
    .map((e) => e.delta)
    .join("");

describe("withFailureReply", () => {
  it("passes a successful run through unchanged", async () => {
    const ok = [
      { type: "RUN_STARTED", ...run },
      { type: "TEXT_MESSAGE_CHUNK", messageId: "m1", delta: "Najtańsze łóżko 🛏️" },
      { type: "RUN_FINISHED", ...run },
    ];
    const { text, onFailure } = await pass(ok);
    expect(text).toBe(encode(ok));
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("accepts a stream of strings, which is what CopilotKit writes", async () => {
    const text = encode([
      { type: "RUN_STARTED", ...run },
      { type: "TEXT_MESSAGE_CHUNK", messageId: "m1", delta: "Łóżko" },
      { type: "RUN_FINISHED", ...run },
    ]);
    const onFailure = vi.fn();
    const stream = new ReadableStream<string>({
      start(controller) {
        for (let i = 0; i < text.length; i += 10) {
          controller.enqueue(text.slice(i, i + 10));
        }
        controller.close();
      },
    });
    expect(
      await new Response(withFailureReply(stream, run, onFailure)).text(),
    ).toBe(text);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("replaces an error with an apology and the shop contact", async () => {
    const { events, onFailure } = await pass([
      { type: "RUN_STARTED", ...run },
      { type: "RUN_ERROR", message: "You have no credits remaining" },
    ]);
    expect(textOf(events)).toBe(FAILURE_REPLY);
    expect(FAILURE_REPLY).toContain(STORE.email);
    expect(events.map((e) => e.type)).not.toContain("RUN_ERROR");
    expect(events.at(-1)).toEqual({ type: "RUN_FINISHED", ...run });
    expect(onFailure).toHaveBeenCalledWith("You have no credits remaining");
  });

  it("starts the run itself when the agent failed before starting it", async () => {
    const { events } = await pass([{ type: "RUN_ERROR", message: "x" }]);
    expect(events[0]).toEqual({ type: "RUN_STARTED", ...run });
    expect(events.filter((e) => e.type === "RUN_STARTED")).toHaveLength(1);
  });

  it("marks tool calls of the failed run as not performed", async () => {
    const { events } = await pass([
      { type: "RUN_STARTED", ...run },
      { type: "TOOL_CALL_START", toolCallId: "done", toolCallName: "showCart" },
      { type: "TOOL_CALL_END", toolCallId: "done" },
      { type: "TOOL_CALL_START", toolCallId: "cut", toolCallName: "addToCart" },
      { type: "TOOL_CALL_ARGS", toolCallId: "cut", delta: '{"productId":1,' },
      { type: "RUN_ERROR", message: "x" },
    ]);
    const results = events.filter((e) => e.type === "TOOL_CALL_RESULT");
    expect(results.map((e) => e.toolCallId)).toEqual(["done", "cut"]);
    expect(results[0].content).toMatch(/^ERROR/);
    // Кожен виклик закрито рівно один раз
    expect(
      events.filter((e) => e.type === "TOOL_CALL_END").map((e) => e.toolCallId),
    ).toEqual(["done", "cut"]);
  });

  it("closes an unfinished message before the apology", async () => {
    const { events } = await pass([
      { type: "RUN_STARTED", ...run },
      { type: "TEXT_MESSAGE_START", messageId: "m1", role: "assistant" },
      { type: "TEXT_MESSAGE_CONTENT", messageId: "m1", delta: "Pole" },
      { type: "RUN_ERROR", message: "x" },
    ]);
    const closed = events.findIndex(
      (e) => e.type === "TEXT_MESSAGE_END" && e.messageId === "m1",
    );
    const apology = events.findIndex((e) => e.delta === FAILURE_REPLY);
    expect(closed).toBeGreaterThan(-1);
    expect(closed).toBeLessThan(apology);
  });

  it("apologises when the stream ends or breaks in the middle", async () => {
    const started = [{ type: "RUN_STARTED", ...run }];
    const ended = await pass(started);
    expect(textOf(ended.events)).toBe(FAILURE_REPLY);

    const broken = await pass(started, new Error("socket closed"));
    expect(textOf(broken.events)).toBe(FAILURE_REPLY);
    expect(broken.onFailure).toHaveBeenCalledWith("socket closed");
  });
});

describe("botReply", () => {
  it("is a complete run with one message", async () => {
    const events = decode(await botReply(run, "Cześć").text());
    expect(events[0]).toEqual({ type: "RUN_STARTED", ...run });
    expect(textOf(events)).toBe("Cześć");
    expect(events.at(-1)).toEqual({ type: "RUN_FINISHED", ...run });
  });
});
