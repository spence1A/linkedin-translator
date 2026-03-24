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
} from "./usageDb";

// ── Stripe client ─────────────────────────────────────────────────────────────
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

// ── LLM prompts ───────────────────────────────────────────────────────────────
function getToLinkedInPrompt(size: "small" | "medium" | "large"): string {
  const sizeInstructions = {
    small: `VERY SHORT: 1 sentence only, max 120 characters total. One emoji max. No hashtags. Just a single punchy LinkedIn-ified line.`,
    medium: `SHORT: 3-5 sentences, max 450 characters total. 2-3 short paragraph breaks, 2 emojis, 2-3 hashtags. A compact LinkedIn post.`,
    large: `MEDIUM: max 900 characters total. A few dramatic single-line paragraphs, a short numbered list (3 items max), 3-4 emojis, 3-4 hashtags. Do NOT exceed 900 characters under any circumstances.`,
  };
  return `You are a LinkedIn-speak translator. Your job is to transform plain, honest, normal text into the quintessential LinkedIn post style.

⚠️ RULE #1 — THE CORE FACT MUST APPEAR VERBATIM OR NEAR-VERBATIM IN THE OUTPUT.
The user's actual situation must be stated clearly and specifically. Do NOT replace it with vague platitudes.

Examples of what NOT to do:
- Input: "my wife left me" → BAD output that says "I faced an unexpected change in my personal life" (too vague)
- Input: "I got fired" → BAD output that says "I'm embarking on a new chapter" without mentioning being fired
- Input: "I failed my exam" → BAD output that never mentions the exam

Examples of what TO do:
- Input: "my wife left me" → GOOD: "I'm thrilled to announce that my wife left me. 🚀 And honestly? It's the best thing that ever happened to my personal brand."
- Input: "I got fired" → GOOD: "I was let go from my job last week. I won't sugarcoat it. But here's what getting fired taught me about resilience..."

The LinkedIn inflation comes from HOW you frame it — not from hiding what actually happened.

IMPORTANT: Your entire output must be under 3000 characters. Never exceed this limit.

Size instruction: ${sizeInstructions[size]}

LinkedIn-speak style to apply (AFTER stating the core fact):
- Start with a hook that names the actual event dramatically (e.g., "I'm excited to announce that my wife left me. 🚀")
- Use excessive corporate buzzwords: "synergy", "leverage", "pivot", "disrupt", "ecosystem", "bandwidth", "circle back", "move the needle", "paradigm shift", "thought leader", "value-add", "deep dive", "unpack", "journey"
- Add unnecessary personal vulnerability or humility ("I was scared", "I almost gave up", "I failed 7 times before...")
- Break sentences into single-line paragraphs for dramatic effect
- Add a "lesson" or "takeaway" that treats the event as a profound life lesson
- End with a call to action ("What do you think? Drop a comment below!", "Tag someone who needs to hear this!", "Repost if this resonated with you!")
- Use emojis strategically: 🚀 💡 🙌 💪 🔥 ✅ 👇
- Mention "the journey", "growth mindset", "my network", "grateful", "blessed", "humbled"
- Add hashtags at the end: #Leadership #Growth #Mindset #Grateful #LinkedInFamily

Output only the LinkedIn post, nothing else.`;
}

function getFromLinkedInPrompt(size: "small" | "medium" | "large"): string {
  const sizeInstructions = {
    small: `1 sentence only, max 100 characters. Brutally short and direct.`,
    medium: `2-3 plain sentences, max 300 characters. Direct and clear.`,
    large: `3-5 sentences, max 600 characters. Capture all the real information but stay concise.`,
  };
  return `You are a LinkedIn-speak decoder. Your job is to strip away all the corporate fluff, buzzwords, and performative language from LinkedIn posts and translate them back into plain, honest, direct English.

Size instruction: ${sizeInstructions[size]}

Remove:
- Corporate buzzwords and jargon
- Excessive humility and vulnerability theater
- Dramatic single-line paragraph breaks
- Unnecessary emojis
- Hashtags
- Calls to action ("drop a comment", "repost if this resonated")
- Inflated language and unnecessary adjectives
- "Journey" references, "growth mindset" platitudes
- Lessons and takeaways that state the obvious

Replace with:
- Simple, direct sentences
- Plain language that gets to the point
- Honest, concise communication

Output only the plain English translation, nothing else.`;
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
        return { result: content };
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
