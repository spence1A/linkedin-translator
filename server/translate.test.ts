import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the LLM module
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

// Mock usage DB
vi.mock("./usageDb", () => ({
  getGuestUsageToday: vi.fn().mockResolvedValue(0),
  incrementGuestUsage: vi.fn().mockResolvedValue(undefined),
  getUserUsageThisMonth: vi.fn().mockResolvedValue(0),
  incrementUserUsage: vi.fn().mockResolvedValue(undefined),
  getUserById: vi.fn().mockResolvedValue({ id: 1, stripeSubscriptionId: null }),
  setStripeCustomer: vi.fn().mockResolvedValue(undefined),
  clearStripeSubscription: vi.fn().mockResolvedValue(undefined),
  getUserByStripeCustomerId: vi.fn().mockResolvedValue(null),
}));

import { invokeLLM } from "./_core/llm";
import {
  getGuestUsageToday,
  getUserUsageThisMonth,
  getUserById,
  incrementGuestUsage,
  incrementUserUsage,
} from "./usageDb";

const MOCK_LLM_RESPONSE = {
  choices: [{ message: { content: "I'm humbled to announce I'm going to the store. 🚀 #Journey" } }],
};

const MOCK_DECODE_RESPONSE = {
  choices: [{ message: { content: "I am going to the store." } }],
};

function createGuestContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: { "x-forwarded-for": "1.2.3.4" },
      socket: { remoteAddress: "1.2.3.4" },
    } as unknown as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUserContext(overrides: { stripeSubscriptionId?: string | null } = {}): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "user-42",
      email: "user@example.com",
      name: "Test User",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("translate.toLinkedIn — guest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invokeLLM).mockResolvedValue(MOCK_LLM_RESPONSE as never);
    vi.mocked(getGuestUsageToday).mockResolvedValue(0);
  });

  it("translates successfully when under guest limit", async () => {
    const caller = appRouter.createCaller(createGuestContext());
    const result = await caller.translate.toLinkedIn({ text: "I am going to the store." });
    expect(result.result).toContain("humbled");
    expect(incrementGuestUsage).toHaveBeenCalledOnce();
  });

  it("throws GUEST_LIMIT_REACHED when at limit", async () => {
    vi.mocked(getGuestUsageToday).mockResolvedValue(5);
    const caller = appRouter.createCaller(createGuestContext());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("GUEST_LIMIT_REACHED");
    expect(incrementGuestUsage).not.toHaveBeenCalled();
  });

  it("rejects empty input", async () => {
    const caller = appRouter.createCaller(createGuestContext());
    await expect(caller.translate.toLinkedIn({ text: "" })).rejects.toThrow();
  });

  it("rejects input over 5000 characters", async () => {
    const caller = appRouter.createCaller(createGuestContext());
    await expect(caller.translate.toLinkedIn({ text: "a".repeat(5001) })).rejects.toThrow();
  });
});

describe("translate.fromLinkedIn — guest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invokeLLM).mockResolvedValue(MOCK_DECODE_RESPONSE as never);
    vi.mocked(getGuestUsageToday).mockResolvedValue(0);
  });

  it("decodes successfully when under guest limit", async () => {
    const caller = appRouter.createCaller(createGuestContext());
    const result = await caller.translate.fromLinkedIn({ text: "I'm humbled to announce I'm going to the store. 🚀" });
    expect(result.result).toBe("I am going to the store.");
  });

  it("throws GUEST_LIMIT_REACHED when at limit", async () => {
    vi.mocked(getGuestUsageToday).mockResolvedValue(5);
    const caller = appRouter.createCaller(createGuestContext());
    await expect(caller.translate.fromLinkedIn({ text: "Some LinkedIn post" })).rejects.toThrow("GUEST_LIMIT_REACHED");
  });
});

describe("translate.toLinkedIn — logged-in free user", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invokeLLM).mockResolvedValue(MOCK_LLM_RESPONSE as never);
    vi.mocked(getUserById).mockResolvedValue({ id: 42, stripeSubscriptionId: null } as never);
    vi.mocked(getUserUsageThisMonth).mockResolvedValue(0);
  });

  it("translates successfully when under free user limit", async () => {
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.translate.toLinkedIn({ text: "I got a new job." });
    expect(result.result).toContain("humbled");
    expect(incrementUserUsage).toHaveBeenCalledWith(42);
  });

  it("throws FREE_LIMIT_REACHED when free user hits limit", async () => {
    vi.mocked(getUserUsageThisMonth).mockResolvedValue(10);
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("FREE_LIMIT_REACHED");
  });
});

describe("translate.toLinkedIn — subscribed user", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invokeLLM).mockResolvedValue(MOCK_LLM_RESPONSE as never);
    vi.mocked(getUserById).mockResolvedValue({ id: 42, stripeSubscriptionId: "sub_test123" } as never);
    vi.mocked(getUserUsageThisMonth).mockResolvedValue(0);
  });

  it("translates successfully for subscriber", async () => {
    const caller = appRouter.createCaller(createUserContext());
    const result = await caller.translate.toLinkedIn({ text: "I got a promotion." });
    expect(result.result).toBeTruthy();
    expect(incrementUserUsage).toHaveBeenCalledWith(42);
  });

  it("throws MONTHLY_LIMIT_REACHED when subscriber hits 499 limit", async () => {
    vi.mocked(getUserUsageThisMonth).mockResolvedValue(499);
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("MONTHLY_LIMIT_REACHED");
  });
});

describe("usage.status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getGuestUsageToday).mockResolvedValue(3);
  });

  it("returns guest status with correct remaining count", async () => {
    const caller = appRouter.createCaller(createGuestContext());
    const status = await caller.usage.status();
    expect(status.type).toBe("guest");
    expect(status.used).toBe(3);
    expect(status.limit).toBe(5);
    expect(status.remaining).toBe(2);
    expect(status.canTranslate).toBe(true);
  });

  it("returns canTranslate=false when guest is at limit", async () => {
    vi.mocked(getGuestUsageToday).mockResolvedValue(5);
    const caller = appRouter.createCaller(createGuestContext());
    const status = await caller.usage.status();
    expect(status.canTranslate).toBe(false);
    expect(status.remaining).toBe(0);
  });
});
