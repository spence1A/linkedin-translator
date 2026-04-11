/**
 * BS Detector tRPC router.
 * Profiles and job entries can be created manually or auto-populated via Apify.
 * All write operations require authentication.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { extractLinkedInSlug } from "../linkedinScraper";
import {
  getProfileBySlug,
  getAllProfiles,
  searchProfiles,
  createProfileManual,
  updateProfileName,
  addJobEntryManual,
  getJobEntriesForProfile,
  getCommentsForJobEntry,
  createComment,
  markCommentVerified,
  markCommentRejected,
  getAllCommentsForAdmin,
  upsertVote,
  getCommentCountForProfile,
  getCommentCountsForJobEntries,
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
      if (!profile) return { profile: null, jobEntries: [], commentCount: 0, commentCounts: {} };
      const entries = await getJobEntriesForProfile(profile.id);
      const commentCount = await getCommentCountForProfile(profile.id);
      const commentCounts = await getCommentCountsForJobEntries(profile.id);
      return { profile, jobEntries: entries, commentCount, commentCounts };
    }),

  /**
   * Get all profiles (for the "recently reviewed" section).
   */
  listProfiles: publicProcedure.query(async () => {
    return getAllProfiles(10);
  }),

  /**
   * Text search across existing profiles by name or slug.
   * Used for the search-as-you-type suggestions dropdown.
   */
  searchProfiles: publicProcedure
    .input(z.object({ query: z.string() }))
    .query(async ({ input }) => {
      if (!input.query.trim()) return [];
      return searchProfiles(input.query);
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
   * Add a comment on a job entry. Requires login (Google OAuth).
   * commenterLinkedinUrl is required and kept private for admin verification.
   */
  addComment: protectedProcedure
    .input(
      z.object({
        jobEntryId: z.number(),
        relationshipType: z.enum(["same_company", "partner_company"]),
        // Only required for partner_company; for same_company we use empty string
        commenterCompany: z.string().max(200).default(""),
        overlapStart: z.string().optional(),
        overlapEnd: z.string().optional(),
        commentText: z.string().min(10).max(2000),
        commenterLinkedinUrl: z.string().url("Please enter a valid LinkedIn URL").optional(),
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
        commenterLinkedinUrl: input.commenterLinkedinUrl,
      });
      return { comment };
    }),

  /**
   * Admin: get all comments across all profiles for verification.
   * Owner-only.
   */
  adminGetAllComments: protectedProcedure.mutation(async ({ ctx }) => {
    if (ctx.user.openId !== process.env.OWNER_OPEN_ID) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
    }
    return getAllCommentsForAdmin();
  }),

  /**
   * Admin: approve a comment (mark as verified).
   */
  adminVerifyComment: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.openId !== process.env.OWNER_OPEN_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      }
      await markCommentVerified(input.commentId);
      return { success: true };
    }),

  /**
   * Admin: reject a comment.
   */
  adminRejectComment: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.openId !== process.env.OWNER_OPEN_ID) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      }
      await markCommentRejected(input.commentId);
      return { success: true };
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

  /**
   * Auto-populate a profile's work experience from LinkedIn via Apify.
   * Creates the profile if it doesn't exist, then upserts all job entries.
   * Requires login.
   */
  scrapeAndPopulate: protectedProcedure
    .input(z.object({ linkedinUrl: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const slug = extractLinkedInSlug(input.linkedinUrl);
      if (!slug) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That doesn't look like a valid LinkedIn profile URL.",
        });
      }

      const apiKey = process.env.APIFY_API_KEY;
      if (!apiKey) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Apify API key not configured.",
        });
      }

      // Call Apify harvestapi LinkedIn profile scraper
      const apifyUrl = `https://api.apify.com/v2/acts/harvestapi~linkedin-profile-scraper/run-sync-get-dataset-items?token=${apiKey}&timeout=90`;
      const apifyRes = await fetch(apifyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: [`https://www.linkedin.com/in/${slug}`] }),
        signal: AbortSignal.timeout(100_000),
      });

      if (!apifyRes.ok) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Apify returned ${apifyRes.status}. Please try again.`,
        });
      }

      const results = (await apifyRes.json()) as any[];
      if (!results || results.length === 0 || results[0]?.error) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: results?.[0]?.error ?? "Could not find that LinkedIn profile. It may be private or not exist.",
        });
      }

      const data = results[0];
      // Apify may return firstName/lastName or a combined fullName field
      const rawFullName = [data.firstName, data.lastName].filter(Boolean).join(" ")
        || data.fullName
        || data.name
        || "";
      // Reject "Join LinkedIn" or empty names that indicate a blocked/private profile
      const fullName = rawFullName && rawFullName !== "Join LinkedIn" ? rawFullName : slug;
      const headline = data.headline ?? "";
      const photo = data.profilePicture ?? data.photo?.url ?? null;

      // Upsert the profile — also fix stale "Join LinkedIn" names
      let profile = await getProfileBySlug(slug);
      if (!profile) {
        profile = await createProfileManual(
          slug,
          `https://www.linkedin.com/in/${slug}/`,
          fullName,
          headline,
          ctx.user.id,
          photo
        );
      } else if (
        !profile.fullName ||
        profile.fullName === "Join LinkedIn" ||
        profile.fullName === slug ||
        // Fix any profile whose name is still a URL slug (contains hyphens but no spaces)
        (profile.fullName.includes("-") && !profile.fullName.includes(" ") && fullName !== slug)
      ) {
        // Update stale name from a previous failed scrape
        await updateProfileName(profile.id, fullName, headline, photo);
        profile = { ...profile, fullName, headline };
      }

      // Upsert job entries from experience array
      const experiences: any[] = Array.isArray(data.experience) ? data.experience : [];
      const addedEntries = [];
      for (const exp of experiences) {
        const company = exp.companyName ?? "Unknown Company";
        const title = exp.position ?? exp.title ?? "Unknown Title";
        const startDate = exp.startDate?.text ?? exp.startDate?.year?.toString() ?? "";
        const endDate = exp.endDate?.text === "Present" ? "Present" : (exp.endDate?.text ?? exp.endDate?.year?.toString() ?? "Present");
        const description = exp.description ?? "";
        const entry = await addJobEntryManual({ profileId: profile.id, company, title, startDate, endDate, description });
        addedEntries.push(entry);
      }

      const commentCount = await getCommentCountForProfile(profile.id);
      return { profile, jobEntries: addedEntries, commentCount, scraped: true };
    }),
});
