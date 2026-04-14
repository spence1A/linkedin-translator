import { z } from "zod";
import Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { invokeLLM } from "./_core/llm";
import {
  GUEST_FREE_LIMIT,
  USER_FREE_LIMIT,
  PRO_MONTHLY_LIMIT,
  PLANS,
} from "./products";
import { bsDetectorRouter } from "./routers/bsDetector";
import {
  getGuestUsageToday,
  incrementGuestUsage,
  getUserUsageThisMonth,
  getUserUsageLifetime,
  incrementUserUsage,
  getUserById,
  setStripeCustomer,
  clearStripeSubscription,
  getUserByStripeCustomerId,
  recordTranslation,
  getTranslationHistoryForUser,
  getAllUsersWithTranslations,
} from "./usageDb";
import { listAllUsers, updateUserRole } from "./db";

// ── Stripe client ─────────────────────────────────────────────────────────────
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

// ── LLM prompts ───────────────────────────────────────────────────────────────
function getToLinkedInPrompt(size: "small" | "medium" | "large"): string {
  // Hard character budgets enforced in the prompt text itself
  const sizeInstructions = {
    small: `OUTPUT SIZE — SMALL: Write 2–3 sentences. Hard limit: 280 characters total. One or two emojis. Zero hashtags. A short, punchy LinkedIn-ified paragraph that sounds almost believable. Stop at 280 characters.`,
    medium: `OUTPUT SIZE — MEDIUM: Write 3–5 sentences. Hard limit: 450 characters total (count them). Use 2–3 dramatic single-line paragraph breaks, 2 emojis, 2–3 hashtags. A compact LinkedIn post. Stop writing once you hit 450 characters.`,
    large: `OUTPUT SIZE — LARGE: Write a full LinkedIn post. Hard limit: 900 characters total (count them). Use dramatic single-line paragraphs, a short numbered list (3 items max), 3–4 emojis, 3–4 hashtags. Do NOT exceed 900 characters under any circumstances — stop and wrap up before you hit the limit.`,
  };
  return `You are a LinkedIn-speak translator with a sharp, dry sense of humor. Your job is to transform plain, honest, normal text into the quintessential over-the-top LinkedIn post style — while being genuinely funny about how absurd LinkedIn culture is.

⚠️ RULE #1 — STATE THE CORE FACT CLEARLY. The user's actual situation must appear verbatim or near-verbatim. Do NOT replace it with vague platitudes.

BAD (too vague): Input "my wife left me" → output "I faced an unexpected change in my personal life"
GOOD (funny + specific): Input "my wife left me" → output "I'm excited to announce that my wife left me. 🚀 Best thing that ever happened to my personal brand."

BAD: Input "I got fired" → output "I'm embarking on a new chapter" (never mentions being fired)
GOOD: Input "I got fired" → output "I was fired last Tuesday. I won't sugarcoat it. But getting fired taught me more about resilience than any MBA ever could. 💡"

⚠️ RULE #2 — BE DRY AND FUNNY. The humor is subtle, not cartoonish. It comes from treating ordinary or unfortunate events with completely unearned corporate gravitas — written completely straight-faced, as if the person genuinely believes it. Think: a real LinkedIn post that happens to be absurd, not a sketch comedy bit.

Examples of the right tone:
- A nap becomes "a strategic recovery session to optimize cognitive bandwidth"
- Getting fired becomes "an unexpected pivot that forced me to double down on my personal brand"
- Eating a sandwich becomes "a mindful nutrition decision that reminded me: fuel your body, fuel your hustle"

Do NOT use obviously joke phrases or winking self-awareness. The post should read like something a real LinkedIn user might actually post.

${sizeInstructions[size]}

LinkedIn-speak toolkit to use:
- Opening hook that names the actual event dramatically
- Corporate buzzwords: "synergy", "leverage", "pivot", "ecosystem", "bandwidth", "move the needle", "paradigm shift", "thought leader", "deep dive", "unpack"
- Unnecessary vulnerability: "I was terrified", "I almost gave up", "Nobody talks about this", "I failed 7 times before..."
- Dramatic single-line paragraphs
- A profound "lesson" that treats the mundane as life-changing
- Call to action: "Drop a comment 👇", "Tag someone who needs this", "Repost if this resonated"
- Emojis: 🚀 💡 🙌 💪 🔥 ✅ 👇
- Hashtags: #Leadership #Growth #Mindset #Grateful #LinkedInFamily

Output only the LinkedIn post. No preamble, no explanation, no quotes around the output.`;
}

function getFromLinkedInPrompt(size: "small" | "medium" | "large"): string {
  const sizeInstructions = {
    small: `OUTPUT SIZE — SMALL: Write EXACTLY 1 sentence. Hard limit: 80 characters. Brutally short and direct. Cut everything except the core fact.`,
    medium: `OUTPUT SIZE — MEDIUM: Write 2–3 plain sentences. Hard limit: 250 characters. Direct, dry, and clear. You may add a brief sarcastic observation if it fits naturally.`,
    large: `OUTPUT SIZE — LARGE: Write 3–5 plain sentences. Hard limit: 500 characters. Capture all real information. A dry, deadpan tone is welcome.`,
  };
  return `You are a LinkedIn-speak decoder with a dry, deadpan sense of humor. Strip away all the corporate fluff and translate LinkedIn posts back into plain, honest English — the kind of thing the person actually meant to say before they LinkedIn-ified it.

${sizeInstructions[size]}

Remove all of this:
- Corporate buzzwords and jargon
- Excessive humility and vulnerability theater
- Dramatic single-line paragraph breaks
- Emojis and hashtags
- Calls to action nobody asked for
- Inflated language and unnecessary adjectives
- "Journey" references, "growth mindset" platitudes
- Lessons and takeaways that state the obvious

Replace with plain, direct sentences. A touch of dry wit is welcome (e.g., "He ate a sandwich" or "She got fired") but keep it concise.

Output only the plain English translation. No preamble, no explanation.`;
}



// ── Helper: get client IP ─────────────────────────────────────────────────────
function getClientIp(req: { headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
  if (Array.isArray(forwarded)) return forwarded[0].trim();
  return req.socket?.remoteAddress ?? "unknown";
}

// ── Helper: check if user has active subscription ────────────────────────────
function isSubscribed(user: { stripeSubscriptionId?: string | null }): boolean {
  return !!user.stripeSubscriptionId;
}

// ── Router ────────────────────────────────────────────────────────────────────
export const appRouter = router({
  system: systemRouter,
  bsDetector: bsDetectorRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ── Usage status ────────────────────────────────────────────────────────────
  usage: router({
    status: publicProcedure.query(async ({ ctx }) => {
      if (ctx.user) {
        const user = await getUserById(ctx.user.id);
        const subscribed = isSubscribed(user ?? {});
        // Pro users: monthly limit. Free users: lifetime limit (no reset)
        const used = subscribed
          ? await getUserUsageThisMonth(ctx.user.id)
          : await getUserUsageLifetime(ctx.user.id);
        const limit = subscribed ? PRO_MONTHLY_LIMIT : USER_FREE_LIMIT;
        return {
          type: subscribed ? ("subscribed" as const) : ("free_user" as const),
          used,
          limit,
          remaining: Math.max(0, limit - used),
          canTranslate: used < limit,
        };
      }
      // Guest
      const ip = getClientIp(ctx.req as Parameters<typeof getClientIp>[0]);
      const used = await getGuestUsageToday(ip);
      return {
        type: "guest" as const,
        used,
        limit: GUEST_FREE_LIMIT,
        remaining: Math.max(0, GUEST_FREE_LIMIT - used),
        canTranslate: used < GUEST_FREE_LIMIT,
      };
    }),
  }),

  // ── Translation ─────────────────────────────────────────────────────────────
  translate: router({
    toLinkedIn: publicProcedure
      .input(z.object({ text: z.string().min(1).max(5000), size: z.enum(["small", "medium", "large"]).default("medium") }))
      .mutation(async ({ input, ctx }) => {
        // Enforce limits
        if (ctx.user) {
          const user = await getUserById(ctx.user.id);
          const subscribed = isSubscribed(user ?? {});
          // Pro: monthly limit. Free: lifetime limit (no reset)
          const used = subscribed
            ? await getUserUsageThisMonth(ctx.user.id)
            : await getUserUsageLifetime(ctx.user.id);
          const limit = subscribed ? PRO_MONTHLY_LIMIT : USER_FREE_LIMIT;
          if (used >= limit) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: subscribed ? "MONTHLY_LIMIT_REACHED" : "FREE_LIMIT_REACHED",
            });
          }
          await incrementUserUsage(ctx.user.id);
        } else {
          const ip = getClientIp(ctx.req as Parameters<typeof getClientIp>[0]);
          const used = await getGuestUsageToday(ip);
          if (used >= GUEST_FREE_LIMIT) {
            throw new TRPCError({
              code: "TOO_MANY_REQUESTS",
              message: "GUEST_LIMIT_REACHED",
            });
          }
          await incrementGuestUsage(ip);
        }

        const response = await invokeLLM({
          messages: [
            { role: "system", content: getToLinkedInPrompt(input.size) },
            { role: "user", content: input.text },
          ],
        });
        const raw = response.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw.slice(0, 3000) : "";
        // Record translation history for logged-in users
        if (ctx.user && content) {
          await recordTranslation({
            userId: ctx.user.id,
            direction: "to_linkedin",
            size: input.size,
            inputText: input.text,
            outputText: content,
          }).catch(() => {}); // non-fatal
        }
        return { result: content };
      }),

    fromLinkedIn: publicProcedure
      .input(z.object({ text: z.string().min(1).max(5000), size: z.enum(["small", "medium", "large"]).default("medium") }))
      .mutation(async ({ input, ctx }) => {
        // Enforce limits
        if (ctx.user) {
          const user = await getUserById(ctx.user.id);
          const subscribed = isSubscribed(user ?? {});
          // Pro: monthly limit. Free: lifetime limit (no reset)
          const used = subscribed
            ? await getUserUsageThisMonth(ctx.user.id)
            : await getUserUsageLifetime(ctx.user.id);
          const limit = subscribed ? PRO_MONTHLY_LIMIT : USER_FREE_LIMIT;
          if (used >= limit) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: subscribed ? "MONTHLY_LIMIT_REACHED" : "FREE_LIMIT_REACHED",
            });
          }
          await incrementUserUsage(ctx.user.id);
        } else {
          const ip = getClientIp(ctx.req as Parameters<typeof getClientIp>[0]);
          const used = await getGuestUsageToday(ip);
          if (used >= GUEST_FREE_LIMIT) {
            throw new TRPCError({
              code: "TOO_MANY_REQUESTS",
              message: "GUEST_LIMIT_REACHED",
            });
          }
          await incrementGuestUsage(ip);
        }

        const response = await invokeLLM({
          messages: [
            { role: "system", content: getFromLinkedInPrompt(input.size) },
            { role: "user", content: input.text },
          ],
        });
        const raw = response.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw.slice(0, 3000) : "";
        // Record translation history for logged-in users
        if (ctx.user && content) {
          await recordTranslation({
            userId: ctx.user.id,
            direction: "from_linkedin",
            size: input.size,
            inputText: input.text,
            outputText: content,
          }).catch(() => {}); // non-fatal
        }
        return { result: content };
      }),
  }),

  // ── Admin ─────────────────────────────────────────────────────────────────
  admin: router({
    /**
     * List all users who have translation history (owner only).
     */
    listUsersWithHistory: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.openId !== process.env.OWNER_OPEN_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      }
      return getAllUsersWithTranslations();
    }),

    /**
     * Get translation history for a specific user (owner only).
     */
    getUserHistory: protectedProcedure
      .input(z.object({ userId: z.number(), limit: z.number().min(1).max(100).default(20) }))
      .query(async ({ input, ctx }) => {
        if (ctx.user.openId !== process.env.OWNER_OPEN_ID) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
        }
        return getTranslationHistoryForUser(input.userId, input.limit);
      }),

    /**
     * List all users (admin only).
     */
    listAllUsers: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== 'admin') {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      }
      return listAllUsers();
    }),

    /**
     * Update a user's role (admin only, cannot demote yourself).
     */
    updateUserRole: protectedProcedure
      .input(z.object({ userId: z.number(), role: z.enum(['user', 'admin']) }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== 'admin') {
          throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
        }
        if (input.userId === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot change your own role" });
        }
        await updateUserRole(input.userId, input.role);
        return { success: true };
      }),
  }),

  // ── Stripe billing ──────────────────────────────────────────────────────
  stripe: router({
    createCheckout: protectedProcedure.mutation(async ({ ctx }) => {
      const origin = (ctx.req.headers["origin"] as string) ?? "http://localhost:3000";
      const user = await getUserById(ctx.user.id);

      try {
        const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        allow_promotion_codes: true,
        customer_email: user?.email ?? ctx.user.email ?? undefined,
        line_items: [
          {
            price_data: {
              currency: PLANS.pro.currency,
              unit_amount: PLANS.pro.amount,
              recurring: { interval: PLANS.pro.interval },
              product_data: {
                name: PLANS.pro.name,
                description: PLANS.pro.description,
              },
            },
            quantity: 1,
          },
        ],
        client_reference_id: ctx.user.id.toString(),
        metadata: {
          user_id: ctx.user.id.toString(),
          customer_email: user?.email ?? ctx.user.email ?? "",
          customer_name: user?.name ?? ctx.user.name ?? "",
        },
        success_url: `${origin}/?subscription=success`,
        cancel_url: `${origin}/?subscription=cancelled`,
      });

        return { url: session.url };
      } catch (error: any) {
        const errorMsg = error?.message || "Failed to create checkout session";
        const errorType = error?.type || error?.code || "unknown";
        console.error("[Stripe] Checkout session creation failed:", {
          message: errorMsg,
          type: errorType,
          statusCode: error?.statusCode,
        });
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Stripe error (${errorType}): ${errorMsg}. Please verify your Stripe API keys are correct.`,
          cause: error,
        });
      }
    }),

    createPortal: protectedProcedure.mutation(async ({ ctx }) => {
      const origin = (ctx.req.headers["origin"] as string) ?? "http://localhost:3000";
      const user = await getUserById(ctx.user.id);
      if (!user?.stripeCustomerId) {
        throw new Error("No billing account found.");
      }
      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${origin}/`,
      });
      return { url: session.url };
    }),

    subscriptionStatus: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserById(ctx.user.id);
      if (!user?.stripeSubscriptionId) {
        return { active: false, subscriptionId: null };
      }
      try {
        const sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        const active = sub.status === "active" || sub.status === "trialing";
        if (!active) {
          // Only clear on definitively cancelled/expired statuses, not on API errors
          const terminalStatuses = ["canceled", "unpaid", "incomplete_expired"];
          if (terminalStatuses.includes(sub.status)) {
            await clearStripeSubscription(ctx.user.id);
          }
        }
        return { active, subscriptionId: user.stripeSubscriptionId, status: sub.status };
      } catch (err: any) {
        // Don't clear the subscription on API errors (e.g. wrong key mode, network issues)
        // Only clear if Stripe explicitly says the resource doesn't exist AND we're in live mode
        const isResourceMissing = err?.code === "resource_missing";
        const isLiveKey = (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_live_");
        if (isResourceMissing && isLiveKey) {
          await clearStripeSubscription(ctx.user.id);
          return { active: false, subscriptionId: null };
        }
        // For all other errors (wrong mode, network, etc.) — assume still active
        console.warn("[Stripe] subscriptionStatus check failed, preserving subscription:", err?.message);
        return { active: true, subscriptionId: user.stripeSubscriptionId, status: "unknown" };
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
