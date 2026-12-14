import { describe, expect, it } from "vitest";
import { withLanguageReminder } from "@/lib/assistant-language";

type Message = { id: string; role: string; content?: string };

const user: Message = { id: "u", role: "user", content: "Anything cheap?" };
const call: Message = { id: "a", role: "assistant" };
const result: Message = { id: "t", role: "tool", content: '{"products":[]}' };

describe("withLanguageReminder", () => {
  it("quotes the customer's message after a tool result", () => {
    const input = { threadId: "t", messages: [user, call, result] };
    const output = withLanguageReminder(input);

    expect(output.messages.slice(0, 2)).toEqual([user, call]);
    expect(output.messages[2].content).toContain('{"products":[]}');
    expect(output.messages[2].content).toContain('"Anything cheap?"');
    expect(result.content).toBe('{"products":[]}');
  });

  it("uses the latest customer message", () => {
    const next = { id: "u2", role: "user", content: "Є щось недороге?" };
    const output = withLanguageReminder({
      messages: [user, call, result, next, call, result],
    });
    expect(output.messages[5].content).toContain("Є щось недороге?");
    expect(output.messages[5].content).not.toContain("Anything cheap?");
  });

  it("changes nothing before a tool was used", () => {
    const input = { messages: [user] };
    expect(withLanguageReminder(input)).toBe(input);
  });
});
