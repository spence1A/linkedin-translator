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
import crypto from "crypto";

function hashEntry(company: string, title: string, startDate: string): string {
  return crypto
    .createHash("sha256")
    .update(`${company}|${title}|${startDate}`)
    .digest("hex")
    .substring(0, 16);
}

// ── Profile helpers ─────────────────────────────────────────────────────────

export async function searchProfiles(query: string, limit = 8): Promise<LinkedinProfile[]> {
  const db = await getDb();
  if (!db || !query.trim()) return [];
  const like = `%${query.trim()}%`;
  const rows = await db.execute(
    sql`SELECT * FROM linkedin_profiles WHERE fullName LIKE ${like} OR linkedinSlug LIKE ${like} ORDER BY scrapedAt DESC LIMIT ${limit}`
  );
  return ((rows[0] as unknown) as any[]) as LinkedinProfile[];
}

export async function getAllProfiles(limit = 10): Promise<LinkedinProfile[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(linkedinProfiles)
    .orderBy(sql`scrapedAt DESC`)
    .limit(limit);
}

export async function updateProfileName(
  profileId: number,
  fullName: string,
  headline: string,
  photoUrl?: string | null
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(linkedinProfiles)
    .set({ fullName, headline, ...(photoUrl !== undefined ? { photoUrl } : {}) })
    .where(eq(linkedinProfiles.id, profileId));
}

export async function createProfileManual(
  slug: string,
  fullUrl: string,
  fullName: string,
  headline: string,
  createdByUserId: number,
  photoUrl?: string | null
): Promise<LinkedinProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(linkedinProfiles).values({
    linkedinSlug: slug,
    fullUrl,
    fullName,
    headline,
    profilePhotoUrl: photoUrl ?? "",
    workExperienceJson: JSON.stringify([]),
    scrapedByUserId: createdByUserId,
    scrapedAt: new Date(),
  });

  const created = await getProfileBySlug(slug);
  if (!created) throw new Error("Failed to create profile");
  return created;
}

export async function addJobEntryManual(params: {
  profileId: number;
  company: string;
  title: string;
  startDate: string;
  endDate: string;
  description: string;
}): Promise<JobEntry> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const entryHash = hashEntry(params.company, params.title, params.startDate);

  // Check if this entry already exists
  const existing = await db
    .select()
    .from(jobEntries)
    .where(and(eq(jobEntries.profileId, params.profileId), eq(jobEntries.entryHash, entryHash)))
    .limit(1);

  if (existing[0]) return existing[0];

  await db.insert(jobEntries).values({
    profileId: params.profileId,
    company: params.company,
    title: params.title,
    startDate: params.startDate,
    endDate: params.endDate,
    description: params.description,
    entryHash,
  });

  const [created] = await db
    .select()
    .from(jobEntries)
    .where(and(eq(jobEntries.profileId, params.profileId), eq(jobEntries.entryHash, entryHash)))
    .limit(1);

  return created;
}

// ── Profile helpers (original) ────────────────────────────────────────────────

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
  commenterLinkedinUrl?: string;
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
    commenterLinkedinUrl: params.commenterLinkedinUrl ?? null,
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
  commentId: number
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(bsComments)
    .set({ verificationStatus: "verified" })
    .where(eq(bsComments.id, commentId));
}

export async function markCommentRejected(
  commentId: number
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(bsComments)
    .set({ verificationStatus: "rejected" })
    .where(eq(bsComments.id, commentId));
}

export async function getAllCommentsForAdmin(): Promise<(BsComment & {
  profileFullName: string | null;
  profileLinkedinSlug: string;
  jobEntryTitle: string | null;
  jobEntryCompany: string;
  authorName: string | null;
  authorEmail: string | null;
})[]> {
  const db = await getDb();
  if (!db) return [];

  // Join bs_comments -> job_entries -> linkedin_profiles, and users
  const rows = await db.execute(`
    SELECT
      c.*,
      p.fullName AS profileFullName,
      p.linkedinSlug AS profileLinkedinSlug,
      j.title AS jobEntryTitle,
      j.company AS jobEntryCompany,
      u.name AS authorName,
      u.email AS authorEmail
    FROM bs_comments c
    JOIN job_entries j ON j.id = c.jobEntryId
    JOIN linkedin_profiles p ON p.id = j.profileId
    JOIN users u ON u.id = c.authorUserId
    ORDER BY c.createdAt DESC
  `);

  return ((rows[0] as unknown) as any[]).map((r: any) => ({
    ...r,
    profileFullName: r.profileFullName,
    profileLinkedinSlug: r.profileLinkedinSlug,
    jobEntryTitle: r.jobEntryTitle,
    jobEntryCompany: r.jobEntryCompany,
    authorName: r.authorName,
    authorEmail: r.authorEmail,
  }));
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

/**
 * Returns a map of jobEntryId -> comment count for all entries of a profile.
 * Used to show comment badges on job entry cards before expanding.
 */
export async function getCommentCountsForJobEntries(
  profileId: number
): Promise<Record<number, number>> {
  const db = await getDb();
  if (!db) return {};

  const rows = await db.execute(
    sql`SELECT j.id AS jobEntryId, COUNT(c.id) AS cnt
        FROM job_entries j
        LEFT JOIN bs_comments c ON c.jobEntryId = j.id AND c.isHidden = 0
        WHERE j.profileId = ${profileId}
        GROUP BY j.id`
  );

  const result: Record<number, number> = {};
  for (const row of ((rows[0] as unknown) as any[])) {
    result[Number(row.jobEntryId)] = Number(row.cnt ?? 0);
  }
  return result;
}
