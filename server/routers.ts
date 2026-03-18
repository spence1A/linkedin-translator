import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { invokeLLM } from "./_core/llm";

const TO_LINKEDIN_SYSTEM_PROMPT = `You are a LinkedIn-speak translator. Your job is to transform plain, honest, normal text into the quintessential LinkedIn post style.

LinkedIn-speak characteristics to apply:
- Start with a hook or dramatic one-liner (e.g., "I never thought I'd say this, but...", "Unpopular opinion:", "3 years ago, I was...")
- Use excessive corporate buzzwords: "synergy", "leverage", "pivot", "disrupt", "ecosystem", "bandwidth", "circle back", "move the needle", "paradigm shift", "thought leader", "value-add", "deep dive", "unpack", "journey"
- Add unnecessary personal vulnerability or humility ("I was scared", "I almost gave up", "I failed 7 times before...")
- Break sentences into single-line paragraphs for dramatic effect
- Use numbered lists for everything, even simple statements
- Add a "lesson" or "takeaway" at the end
- End with a call to action ("What do you think? Drop a comment below!", "Tag someone who needs to hear this!", "Repost if this resonated with you!")
- Use emojis strategically: 🚀 💡 🙌 💪 🔥 ✅ 👇
- Mention "the journey", "growth mindset", "my network", "grateful", "blessed", "humbled"
- Make mundane things sound like profound life lessons
- Add hashtags at the end: #Leadership #Growth #Mindset #Grateful #LinkedInFamily

Transform the input text into this style. Keep the core meaning but inflate it dramatically. Output only the LinkedIn post, nothing else.`;

const FROM_LINKEDIN_SYSTEM_PROMPT = `You are a LinkedIn-speak decoder. Your job is to strip away all the corporate fluff, buzzwords, and performative language from LinkedIn posts and translate them back into plain, honest, direct English.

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

  translate: router({
    toLinkedIn: publicProcedure
      .input(z.object({ text: z.string().min(1).max(5000) }))
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: TO_LINKEDIN_SYSTEM_PROMPT },
            { role: "user", content: input.text },
          ],
        });
        const raw = response.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw : "";
        return { result: content };
      }),

    fromLinkedIn: publicProcedure
      .input(z.object({ text: z.string().min(1).max(5000) }))
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: FROM_LINKEDIN_SYSTEM_PROMPT },
            { role: "user", content: input.text },
          ],
        });
        const raw = response.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw : "";
        return { result: content };
      }),
  }),
});

export type AppRouter = typeof appRouter;
