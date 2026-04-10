/**
 * BS Detector tRPC router.
 * Profiles and job entries are created manually by users (no scraping).
 * All write operations require authentication.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { extractLinkedInSlug } from "../linkedinScraper";
import {
  getProfileBySlug,
  getAllProfiles,
  createProfileManual,
  addJobEntryManual,
  getJobEntriesForProfile,
  getCommentsForJobEntry,
  createComment,
  markCommentVerified,
  upsertVote,
  getCommentCountForProfile,
} from "../bsDetectorDb";

export const bsDetectorRouter = router({
  /**
   * Search for an existing profile by LinkedIn URL slug.
   * Public — anyone can look up a profile that already exists.
   * Returns null if not found (so the UI can offer to create it).
   */
  findProfile: publicProcedure
    .input(z.object({ linkedinUrl: z.string() }))
    .query(async ({ input }) => {
      const slug = extractLinkedInSlug(input.linkedinUrl);
      if (!slug) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That doesn't look like a valid LinkedIn profile URL. Try: https://www.linkedin.com/in/username",
        });
      }
      const profile = await getProfileBySlug(slug);
      if (!profile) return { profile: null, jobEntries: [], commentCount: 0 };
      const entries = await getJobEntriesForProfile(profile.id);
      const commentCount = await getCommentCountForProfile(profile.id);
      return { profile, jobEntries: entries, commentCount };
    }),

  /**
   * Get all profiles (for the "recently reviewed" section).
   */
  listProfiles: publicProcedure.query(async () => {
    return getAllProfiles(10);
  }),

  /**
   * Create a new profile manually. Requires login.
   * The person submitting provides the subject's name, headline, and LinkedIn URL.
   */
  createProfile: protectedProcedure
    .input(
      z.object({
        linkedinUrl: z.string(),
        fullName: z.string().min(2).max(200),
        headline: z.string().max(300).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const slug = extractLinkedInSlug(input.linkedinUrl);
      if (!slug) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid LinkedIn profile URL.",
        });
      }
      const existing = await getProfileBySlug(slug);
      if (existing) {
        const entries = await getJobEntriesForProfile(existing.id);
        const commentCount = await getCommentCountForProfile(existing.id);
        return { profile: existing, jobEntries: entries, commentCount };
      }
      const profile = await createProfileManual(
        slug,
        `https://www.linkedin.com/in/${slug}/`,
        input.fullName,
        input.headline ?? "",
        ctx.user.id
      );
      return { profile, jobEntries: [], commentCount: 0 };
    }),

  /**
   * Add a job entry to an existing profile. Requires login.
   */
  addJobEntry: protectedProcedure
    .input(
      z.object({
        profileId: z.number(),
        company: z.string().min(1).max(200),
        title: z.string().min(1).max(200),
        startDate: z.string().max(20),
        endDate: z.string().max(20).optional(),
        description: z.string().max(1000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const entry = await addJobEntryManual({
        profileId: input.profileId,
        company: input.company,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate ?? "Present",
        description: input.description ?? "",
      });
      return { entry };
    }),

  /**
   * Get comments for a specific job entry.
   * Logged-out users get a preview (first 1 comment only, truncated).
   */
  getComments: publicProcedure
    .input(z.object({ jobEntryId: z.number() }))
    .query(async ({ input, ctx }) => {
      const all = await getCommentsForJobEntry(input.jobEntryId);
      const isLoggedIn = !!ctx.user;
      if (!isLoggedIn) {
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
