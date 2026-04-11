import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ── Mock LLM ──────────────────────────────────────────────────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "Mocked translation output 🚀" } }],
  }),
}));

// ── Mock usageDb ──────────────────────────────────────────────────────────────
vi.mock("./usageDb", () => ({
  getGuestUsageToday: vi.fn().mockResolvedValue(0),
  incrementGuestUsage: vi.fn().mockResolvedValue(undefined),
  getUserUsageThisMonth: vi.fn().mockResolvedValue(0),
  getUserUsageLifetime: vi.fn().mockResolvedValue(0),
  incrementUserUsage: vi.fn().mockResolvedValue(undefined),
  getUserById: vi.fn().mockResolvedValue({ id: 1, stripeSubscriptionId: null }),
  setStripeCustomer: vi.fn().mockResolvedValue(undefined),
  clearStripeSubscription: vi.fn().mockResolvedValue(undefined),
  getUserByStripeCustomerId: vi.fn().mockResolvedValue(null),
  recordTranslation: vi.fn().mockResolvedValue(undefined),
  getTranslationHistoryForUser: vi.fn().mockResolvedValue([]),
  getAllUsersWithTranslations: vi.fn().mockResolvedValue([]),
}));

// ── Mock Stripe ───────────────────────────────────────────────────────────────
vi.mock("stripe", () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      checkout: { sessions: { create: vi.fn().mockResolvedValue({ url: "https://checkout.stripe.com/test" }) } },
      billingPortal: { sessions: { create: vi.fn().mockResolvedValue({ url: "https://billing.stripe.com/test" }) } },
    })),
  };
});

// ── Context helpers ───────────────────────────────────────────────────────────
function makeGuestCtx(): TrpcContext {
  return {
    user: null,
    req: { headers: { "x-forwarded-for": "1.2.3.4" }, socket: { remoteAddress: "1.2.3.4" } } as unknown as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function makeUserCtx(overrides: Partial<NonNullable<TrpcContext["user"]>> = {}): TrpcContext {
  return {
    user: {
      id: 1, openId: "user-1", email: "test@example.com", name: "Test User",
      loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
      ...overrides,
    },
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as unknown as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────
describe("translate.toLinkedIn", () => {
  it("translates text as a guest (default medium size)", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.toLinkedIn({ text: "I got a new job." });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("accepts small size parameter", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.toLinkedIn({ text: "I got a new job.", size: "small" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("accepts large size parameter", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.toLinkedIn({ text: "I got a new job.", size: "large" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("translates text as a logged-in user", async () => {
    const caller = appRouter.createCaller(makeUserCtx());
    const result = await caller.translate.toLinkedIn({ text: "I got a new job.", size: "medium" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("rejects empty text", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    await expect(caller.translate.toLinkedIn({ text: "" })).rejects.toThrow();
  });

  it("rejects text over 5000 chars", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    await expect(caller.translate.toLinkedIn({ text: "a".repeat(5001) })).rejects.toThrow();
  });
});

describe("translate.fromLinkedIn", () => {
  it("decodes LinkedIn text as a guest (default medium size)", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.fromLinkedIn({ text: "Humbled and blessed to announce my journey 🚀 #Growth" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("accepts small size parameter for decoding", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.fromLinkedIn({ text: "Leveraging synergies.", size: "small" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("accepts large size parameter for decoding", async () => {
    const caller = appRouter.createCaller(makeGuestCtx());
    const result = await caller.translate.fromLinkedIn({ text: "Leveraging synergies.", size: "large" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });

  it("decodes text as a logged-in user", async () => {
    const caller = appRouter.createCaller(makeUserCtx());
    const result = await caller.translate.fromLinkedIn({ text: "Humbled and blessed.", size: "medium" });
    expect(result.result).toBe("Mocked translation output 🚀");
  });
});

describe("translate - guest limit enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guest when daily limit is reached", async () => {
    const { getGuestUsageToday } = await import("./usageDb");
    vi.mocked(getGuestUsageToday).mockResolvedValueOnce(1); // GUEST_FREE_LIMIT is now 1

    const caller = appRouter.createCaller(makeGuestCtx());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("GUEST_LIMIT_REACHED");
  });

  it("blocks free user when free limit is reached", async () => {
    const { getUserUsageLifetime } = await import("./usageDb");
    vi.mocked(getUserUsageLifetime).mockResolvedValueOnce(5);

    const caller = appRouter.createCaller(makeUserCtx());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("FREE_LIMIT_REACHED");
  });

  it("blocks subscriber when monthly limit is reached", async () => {
    const { getUserById, getUserUsageThisMonth } = await import("./usageDb");
    vi.mocked(getUserById).mockResolvedValueOnce({
      id: 1, stripeSubscriptionId: "sub_test123",
    } as NonNullable<Awaited<ReturnType<typeof getUserById>>>);
    vi.mocked(getUserUsageThisMonth).mockResolvedValueOnce(499);

    const caller = appRouter.createCaller(makeUserCtx());
    await expect(caller.translate.toLinkedIn({ text: "Hello" })).rejects.toThrow("MONTHLY_LIMIT_REACHED");
  });
});

describe("usage.status", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("returns guest status with correct limit", async () => {
    const { getGuestUsageToday } = await import("./usageDb");
    vi.mocked(getGuestUsageToday).mockResolvedValueOnce(0);

    const caller = appRouter.createCaller(makeGuestCtx());
    const status = await caller.usage.status();
    expect(status.type).toBe("guest");
    expect(status.used).toBe(0);
    expect(status.limit).toBe(1); // GUEST_FREE_LIMIT is now 1
    expect(status.remaining).toBe(1);
  });

  it("returns free_user status for logged-in non-subscriber", async () => {
    const { getUserUsageLifetime } = await import("./usageDb");
    vi.mocked(getUserUsageLifetime).mockResolvedValueOnce(4);

    const caller = appRouter.createCaller(makeUserCtx());
    const status = await caller.usage.status();
    expect(status.type).toBe("free_user");
    expect(status.used).toBe(4);
  });
});
