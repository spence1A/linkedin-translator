import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, bigint } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  // Stripe customer ID for subscription management
  stripeCustomerId: varchar("stripeCustomerId", { length: 64 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 64 }),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Tracks translation usage per logged-in user per billing month.
 * Resets each calendar month.
 */
export const userUsage = mysqlTable("user_usage", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  // YYYY-MM billing period key e.g. "2026-03"
  billingMonth: varchar("billingMonth", { length: 7 }).notNull(),
  translationCount: int("translationCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserUsage = typeof userUsage.$inferSelect;

/**
 * Tracks translation usage per IP address for anonymous guests.
 * Resets daily.
 */
export const ipUsage = mysqlTable("ip_usage", {
  id: int("id").autoincrement().primaryKey(),
  ipHash: varchar("ipHash", { length: 64 }).notNull(),
  // YYYY-MM-DD date key
  usageDate: varchar("usageDate", { length: 10 }).notNull(),
  translationCount: int("translationCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type IpUsage = typeof ipUsage.$inferSelect;

// ─── BS Detector ─────────────────────────────────────────────────────────────

/**
 * Cached LinkedIn profile data. Scraped on demand, refreshed periodically.
 */
export const linkedinProfiles = mysqlTable("linkedin_profiles", {
  id: int("id").autoincrement().primaryKey(),
  // Normalised LinkedIn profile URL slug e.g. "john-smith-123abc"
  linkedinSlug: varchar("linkedinSlug", { length: 255 }).notNull().unique(),
  fullUrl: text("fullUrl").notNull(),
  fullName: text("fullName"),
  headline: text("headline"),
  profilePhotoUrl: text("profilePhotoUrl"),
  // Raw scraped JSON blob of work experience array
  workExperienceJson: text("workExperienceJson"),
  // Who triggered the first scrape
  scrapedByUserId: int("scrapedByUserId"),
  scrapedAt: timestamp("scrapedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LinkedinProfile = typeof linkedinProfiles.$inferSelect;

/**
 * Individual work experience entries extracted from a scraped profile.
 */
export const jobEntries = mysqlTable("job_entries", {
  id: int("id").autoincrement().primaryKey(),
  profileId: int("profileId").notNull(),
  company: text("company").notNull(),
  title: text("title"),
  startDate: varchar("startDate", { length: 20 }),
  endDate: varchar("endDate", { length: 20 }),
  description: text("description"),
  // Stable hash key so we can match entries across re-scrapes
  entryHash: varchar("entryHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type JobEntry = typeof jobEntries.$inferSelect;

/**
 * Comments left by verified users on specific job entries.
 */
export const bsComments = mysqlTable("bs_comments", {
  id: int("id").autoincrement().primaryKey(),
  jobEntryId: int("jobEntryId").notNull(),
  authorUserId: int("authorUserId").notNull(),
  // "same_company" | "partner_company"
  relationshipType: mysqlEnum("relationshipType", ["same_company", "partner_company"]).notNull(),
  // The company the commenter claims to have worked at (only for partner_company)
  commenterCompany: text("commenterCompany").notNull(),
  // Approximate overlap period the commenter claims
  overlapStart: varchar("overlapStart", { length: 20 }),
  overlapEnd: varchar("overlapEnd", { length: 20 }),
  commentText: text("commentText").notNull(),
  // LinkedIn URL submitted by commenter for admin verification (kept private)
  commenterLinkedinUrl: text("commenterLinkedinUrl"),
  // unverified = pending, verified = admin approved, rejected = admin rejected
  verificationStatus: mysqlEnum("verificationStatus", ["unverified", "verified", "rejected"]).default("unverified").notNull(),
  // LinkedIn URL they submitted for verification (legacy field)
  verifierLinkedinUrl: text("verifierLinkedinUrl"),
  isHidden: int("isHidden").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type BsComment = typeof bsComments.$inferSelect;

/**
 * Credibility votes on individual comments.
 */
export const commentVotes = mysqlTable("comment_votes", {
  id: int("id").autoincrement().primaryKey(),
  commentId: int("commentId").notNull(),
  voterUserId: int("voterUserId").notNull(),
  // "accurate" | "exaggerated"
  vote: mysqlEnum("vote", ["accurate", "exaggerated"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CommentVote = typeof commentVotes.$inferSelect;

/**
 * Stores individual translation events for logged-in users.
 * Used by the admin panel to review a user's translation history.
 */
export const translationHistory = mysqlTable("translation_history", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  direction: mysqlEnum("direction", ["to_linkedin", "from_linkedin"]).notNull(),
  size: mysqlEnum("size", ["small", "medium", "large"]).notNull(),
  inputText: text("inputText").notNull(),
  outputText: text("outputText").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TranslationHistory = typeof translationHistory.$inferSelect;
