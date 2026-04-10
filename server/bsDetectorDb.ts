/**
 * Database helpers for the BS Detector feature.
 */
import { getDb } from "./db";
import {
  linkedinProfiles,
  jobEntries,
  bsComments,
  commentVotes,
  type LinkedinProfile,
  type JobEntry,
  type BsComment,
} from "../drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import type { WorkExperience } from "./linkedinScraper";

// ── Profile helpers ───────────────────────────────────────────────────────────

export async function getProfileBySlug(slug: string): Promise<LinkedinProfile | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(linkedinProfiles)
    .where(eq(linkedinProfiles.linkedinSlug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export async function upsertProfile(
  slug: string,
  fullUrl: string,
  fullName: string,
  headline: string,
  profilePhotoUrl: string,
  workExperience: WorkExperience[],
  scrapedByUserId: number
): Promise<LinkedinProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await getProfileBySlug(slug);

  if (existing) {
    await db
      .update(linkedinProfiles)
      .set({
        fullName,
        headline,
        profilePhotoUrl,
        workExperienceJson: JSON.stringify(workExperience),
        scrapedByUserId,
        scrapedAt: new Date(),
      })
      .where(eq(linkedinProfiles.id, existing.id));

    await syncJobEntries(existing.id, workExperience);
    return (await getProfileBySlug(slug))!;
  }

  await db.insert(linkedinProfiles).values({
    linkedinSlug: slug,
    fullUrl,
    fullName,
    headline,
    profilePhotoUrl,
    workExperienceJson: JSON.stringify(workExperience),
    scrapedByUserId,
    scrapedAt: new Date(),
  });

  const created = await getProfileBySlug(slug);
  if (!created) throw new Error("Failed to create profile");

  await syncJobEntries(created.id, workExperience);
  return created;
}

async function syncJobEntries(
  profileId: number,
  workExperience: WorkExperience[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const existing = await db
    .select()
    .from(jobEntries)
    .where(eq(jobEntries.profileId, profileId));

  const existingHashes = new Set(existing.map((e: JobEntry) => e.entryHash));

  for (const exp of workExperience) {
    if (!existingHashes.has(exp.entryHash)) {
      await db.insert(jobEntries).values({
        profileId,
        company: exp.company,
        title: exp.title,
        startDate: exp.startDate,
        endDate: exp.endDate,
        description: exp.description,
        entryHash: exp.entryHash,
      });
    }
  }
}

export async function getJobEntriesForProfile(profileId: number): Promise<JobEntry[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(jobEntries)
    .where(eq(jobEntries.profileId, profileId));
}

// ── Comment helpers ───────────────────────────────────────────────────────────

export interface CommentWithVotes extends BsComment {
  accurateVotes: number;
  exaggeratedVotes: number;
}

export async function getCommentsForJobEntry(
  jobEntryId: number
): Promise<CommentWithVotes[]> {
  const db = await getDb();
  if (!db) return [];

  const comments = await db
    .select()
    .from(bsComments)
    .where(and(eq(bsComments.jobEntryId, jobEntryId), eq(bsComments.isHidden, 0)));

  const withVotes: CommentWithVotes[] = await Promise.all(
    comments.map(async (c: BsComment) => {
      const votes = await db!
        .select()
        .from(commentVotes)
        .where(eq(commentVotes.commentId, c.id));
      const accurateVotes = votes.filter((v: { vote: string }) => v.vote === "accurate").length;
      const exaggeratedVotes = votes.filter((v: { vote: string }) => v.vote === "exaggerated").length;
      return { ...c, accurateVotes, exaggeratedVotes };
    })
  );

  return withVotes;
}

export async function createComment(params: {
  jobEntryId: number;
  authorUserId: number;
  relationshipType: "same_company" | "partner_company";
  commenterCompany: string;
  overlapStart?: string;
  overlapEnd?: string;
  commentText: string;
}): Promise<BsComment> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(bsComments).values({
    jobEntryId: params.jobEntryId,
    authorUserId: params.authorUserId,
    relationshipType: params.relationshipType,
    commenterCompany: params.commenterCompany,
    overlapStart: params.overlapStart,
    overlapEnd: params.overlapEnd,
    commentText: params.commentText,
    verificationStatus: "unverified",
  });

  const [created] = await db
    .select()
    .from(bsComments)
    .where(eq(bsComments.authorUserId, params.authorUserId))
    .orderBy(sql`createdAt DESC`)
    .limit(1);

  return created;
}

export async function markCommentVerified(
  commentId: number,
  userId: number
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(bsComments)
    .set({ verificationStatus: "verified" })
    .where(and(eq(bsComments.id, commentId), eq(bsComments.authorUserId, userId)));
}

export async function upsertVote(
  commentId: number,
  voterUserId: number,
  vote: "accurate" | "exaggerated"
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const existing = await db
    .select()
    .from(commentVotes)
    .where(
      and(
        eq(commentVotes.commentId, commentId),
        eq(commentVotes.voterUserId, voterUserId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(commentVotes)
      .set({ vote })
      .where(
        and(
          eq(commentVotes.commentId, commentId),
          eq(commentVotes.voterUserId, voterUserId)
        )
      );
  } else {
    await db.insert(commentVotes).values({ commentId, voterUserId, vote });
  }
}

export async function getCommentCountForProfile(profileId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const entries = await getJobEntriesForProfile(profileId);
  if (entries.length === 0) return 0;

  let total = 0;
  for (const entry of entries) {
    const [row] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(bsComments)
      .where(and(eq(bsComments.jobEntryId, entry.id), eq(bsComments.isHidden, 0)));
    total += Number(row?.count ?? 0);
  }
  return total;
}
