import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the LLM module
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

import { invokeLLM } from "./_core/llm";

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("translate.toLinkedIn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns translated LinkedIn-speak text", async () => {
    const mockResponse = {
      choices: [
        {
          message: {
            content:
              "I'm beyond humbled to announce I'm going to the store. 🚀 #Journey #Growth",
          },
        },
      ],
    };
    vi.mocked(invokeLLM).mockResolvedValue(mockResponse as never);

    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.translate.toLinkedIn({ text: "I am going to the store." });

    expect(result.result).toContain("humbled");
    expect(invokeLLM).toHaveBeenCalledOnce();
    const callArgs = vi.mocked(invokeLLM).mock.calls[0][0];
    expect(callArgs.messages[0].role).toBe("system");
    expect(callArgs.messages[1].content).toBe("I am going to the store.");
  });

  it("rejects empty input", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.translate.toLinkedIn({ text: "" })).rejects.toThrow();
  });

  it("rejects input over 5000 characters", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const longText = "a".repeat(5001);
    await expect(caller.translate.toLinkedIn({ text: longText })).rejects.toThrow();
  });

  it("returns empty string when LLM returns non-string content", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      choices: [{ message: { content: [{ type: "text", text: "hello" }] } }],
    } as never);

    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.translate.toLinkedIn({ text: "Hello" });
    expect(result.result).toBe("");
  });
});

describe("translate.fromLinkedIn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns decoded plain English text", async () => {
    const mockResponse = {
      choices: [
        {
          message: {
            content: "I am going to the store.",
          },
        },
      ],
    };
    vi.mocked(invokeLLM).mockResolvedValue(mockResponse as never);

    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.translate.fromLinkedIn({
      text: "I'm beyond humbled to announce I'm going to the store. 🚀 #Journey",
    });

    expect(result.result).toBe("I am going to the store.");
    expect(invokeLLM).toHaveBeenCalledOnce();
  });

  it("rejects empty input", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.translate.fromLinkedIn({ text: "" })).rejects.toThrow();
  });
});
