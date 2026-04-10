/**
 * BS Detector tRPC router.
 * All procedures require authentication (Google OAuth).
 * Scraping is only triggered by logged-in users.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import {
  extractLinkedInSlug,
  normaliseLinkedInUrl,
  scrapeLinkedInProfile,
} from "../linkedinScraper";
import {
  getProfileBySlug,
  upsertProfile,
  getJobEntriesForProfile,
  getCommentsForJobEntry,
  createComment,
  markCommentVerified,
  upsertVote,
  getCommentCountForProfile,
} from "../bsDetectorDb";

// How long before we re-scrape a cached profile (24 hours)
const RESCRAPE_AFTER_MS = 24 * 60 * 60 * 1000;

export const bsDetectorRouter = router({
  /**
   * Look up (and optionally scrape) a LinkedIn profile.
   * Requires login. Returns cached data if fresh enough.
   */
  getProfile: protectedProcedure
    .input(z.object({ linkedinUrl: z.string().url() }))
    .query(async ({ input, ctx }) => {
      const slug = extractLinkedInSlug(input.linkedinUrl);
      if (!slug) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That doesn't look like a valid LinkedIn profile URL. Try: https://www.linkedin.com/in/username",
        });
      }

      // Check cache
      const cached = await getProfileBySlug(slug);
      const isStale =
        !cached ||
        Date.now() - new Date(cached.scrapedAt).getTime() > RESCRAPE_AFTER_MS;

      if (cached && !isStale) {
        const entries = await getJobEntriesForProfile(cached.id);
        const commentCount = await getCommentCountForProfile(cached.id);
        return {
          profile: cached,
          jobEntries: entries,
          commentCount,
          fromCache: true,
        };
      }

      // Scrape fresh data
      try {
        const scraped = await scrapeLinkedInProfile(input.linkedinUrl);
        const profile = await upsertProfile(
          scraped.slug,
          scraped.fullUrl,
          scraped.fullName,
          scraped.headline,
          scraped.profilePhotoUrl,
          scraped.workExperience,
          ctx.user.id
        );
        const entries = await getJobEntriesForProfile(profile.id);
        const commentCount = await getCommentCountForProfile(profile.id);
        return {
          profile,
          jobEntries: entries,
          commentCount,
          fromCache: false,
        };
      } catch (err: unknown) {
        // If scrape fails but we have cached data, return it
        if (cached) {
          const entries = await getJobEntriesForProfile(cached.id);
          const commentCount = await getCommentCountForProfile(cached.id);
          return {
            profile: cached,
            jobEntries: entries,
            commentCount,
            fromCache: true,
          };
        }
        const message = err instanceof Error ? err.message : "Scrape failed";
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Could not load this LinkedIn profile: ${message}`,
        });
      }
    }),

  /**
   * Get comments for a specific job entry.
   * Public: logged-out users get a preview (first 1 comment only).
   * Logged-in users get all comments.
   */
  getComments: publicProcedure
    .input(z.object({ jobEntryId: z.number() }))
    .query(async ({ input, ctx }) => {
      const all = await getCommentsForJobEntry(input.jobEntryId);
      const isLoggedIn = !!ctx.user;

      if (!isLoggedIn) {
        // Preview: return first comment only, with text truncated
        const preview = all.slice(0, 1).map((c) => ({
          ...c,
          commentText: c.commentText.substring(0, 80) + (c.commentText.length > 80 ? "…" : ""),
          isPreview: true,
        }));
        return { comments: preview, totalCount: all.length, isPreview: true };
      }

      return {
        comments: all.map((c) => ({ ...c, isPreview: false })),
        totalCount: all.length,
        isPreview: false,
      };
    }),

  /**
   * Add a comment on a job entry. Requires login.
   * Commenter must specify their relationship type.
   */
  addComment: protectedProcedure
    .input(
      z.object({
        jobEntryId: z.number(),
        relationshipType: z.enum(["same_company", "partner_company"]),
        commenterCompany: z.string().min(1).max(200),
        overlapStart: z.string().optional(),
        overlapEnd: z.string().optional(),
        commentText: z.string().min(10).max(2000),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const comment = await createComment({
        jobEntryId: input.jobEntryId,
        authorUserId: ctx.user.id,
        relationshipType: input.relationshipType,
        commenterCompany: input.commenterCompany,
        overlapStart: input.overlapStart,
        overlapEnd: input.overlapEnd,
        commentText: input.commentText,
      });
      return { comment };
    }),

  /**
   * Submit a LinkedIn URL for verification.
   * We scrape the commenter's own profile and check for date overlap.
   */
  verifyComment: protectedProcedure
    .input(
      z.object({
        commentId: z.number(),
        verifierLinkedinUrl: z.string().url(),
        // The job entry details to check overlap against
        targetCompany: z.string(),
        targetStartDate: z.string(),
        targetEndDate: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Scrape the commenter's own LinkedIn profile
      let verified = false;
      let reason = "no_overlap";

      try {
        const scraped = await scrapeLinkedInProfile(input.verifierLinkedinUrl);

        // Check if any of their jobs overlap with the target job entry
        for (const exp of scraped.workExperience) {
          const companyMatch =
            exp.company.toLowerCase().includes(input.targetCompany.toLowerCase()) ||
            input.targetCompany.toLowerCase().includes(exp.company.toLowerCase());

          if (companyMatch) {
            // Simple year-based overlap check
            const targetStart = parseInt(input.targetStartDate) || 0;
            const targetEnd =
              input.targetEndDate === "Present"
                ? new Date().getFullYear()
                : parseInt(input.targetEndDate) || new Date().getFullYear();
            const expStart = parseInt(exp.startDate) || 0;
            const expEnd =
              exp.endDate === "Present"
                ? new Date().getFullYear()
                : parseInt(exp.endDate) || new Date().getFullYear();

            const overlaps = expStart <= targetEnd && expEnd >= targetStart;
            if (overlaps) {
              verified = true;
              reason = "overlap_confirmed";
              break;
            }
          }
        }
      } catch {
        reason = "scrape_failed";
      }

      if (verified) {
        await markCommentVerified(input.commentId, ctx.user.id);
      }

      return { verified, reason };
    }),

  /**
   * Vote on a comment's credibility.
   */
  voteComment: protectedProcedure
    .input(
      z.object({
        commentId: z.number(),
        vote: z.enum(["accurate", "exaggerated"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await upsertVote(input.commentId, ctx.user.id, input.vote);
      return { success: true };
    }),
});
