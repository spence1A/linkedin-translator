import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { ipUsage, userUsage, users } from "../drizzle/schema";
import { createHash } from "crypto";

/** Returns YYYY-MM-DD for today in UTC */
export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Returns YYYY-MM for the current billing month in UTC */
export function currentBillingMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

/** One-way hash of an IP address for privacy */
export function hashIp(ip: string): string {
  return createHash("sha256").update(ip + "linkedin-translator-salt").digest("hex").slice(0, 32);
}

// ── Guest (IP-based) usage ────────────────────────────────────────────────────

export async function getGuestUsageToday(ip: string): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const hash = hashIp(ip);
  const today = todayUTC();
  const rows = await db
    .select()
    .from(ipUsage)
    .where(and(eq(ipUsage.ipHash, hash), eq(ipUsage.usageDate, today)))
    .limit(1);
  return rows[0]?.translationCount ?? 0;
}

export async function incrementGuestUsage(ip: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const hash = hashIp(ip);
  const today = todayUTC();
  // Single upsert using Drizzle's onDuplicateKeyUpdate with sql helper for atomic increment
  await db
    .insert(ipUsage)
    .values({ ipHash: hash, usageDate: today, translationCount: 1 })
    .onDuplicateKeyUpdate({
      set: { translationCount: sql`${ipUsage.translationCount} + 1` },
    });
}

// ── Logged-in user usage ──────────────────────────────────────────────────────

export async function getUserUsageThisMonth(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const month = currentBillingMonth();
  const rows = await db
    .select()
    .from(userUsage)
    .where(and(eq(userUsage.userId, userId), eq(userUsage.billingMonth, month)))
    .limit(1);
  return rows[0]?.translationCount ?? 0;
}

/** Total translations ever used by a user across all months (for lifetime free limit) */
export async function getUserUsageLifetime(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ count: sql<number>`SUM(${userUsage.translationCount})` })
    .from(userUsage)
    .where(eq(userUsage.userId, userId));
  return Number(rows[0]?.count ?? 0);
}

export async function incrementUserUsage(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const month = currentBillingMonth();
  // Single upsert using Drizzle's onDuplicateKeyUpdate with sql helper for atomic increment
  await db
    .insert(userUsage)
    .values({ userId, billingMonth: month, translationCount: 1 })
    .onDuplicateKeyUpdate({
      set: { translationCount: sql`${userUsage.translationCount} + 1` },
    });
}

// ── Subscription helpers ──────────────────────────────────────────────────────

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return rows[0] ?? null;
}

export async function setStripeCustomer(
  userId: number,
  stripeCustomerId: string,
  stripeSubscriptionId?: string
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const update: Record<string, string> = { stripeCustomerId };
  if (stripeSubscriptionId) update.stripeSubscriptionId = stripeSubscriptionId;
  await db.update(users).set(update).where(eq(users.id, userId));
}

export async function clearStripeSubscription(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({ stripeSubscriptionId: null })
    .where(eq(users.id, userId));
}

export async function getUserByStripeCustomerId(stripeCustomerId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.stripeCustomerId, stripeCustomerId))
    .limit(1);
  return rows[0] ?? null;
}

// ── Translation history ───────────────────────────────────────────────────────

import { translationHistory } from "../drizzle/schema";

export async function recordTranslation(params: {
  userId: number;
  direction: "to_linkedin" | "from_linkedin";
  size: "small" | "medium" | "large";
  inputText: string;
  outputText: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  // Truncate to avoid huge rows
  await db.insert(translationHistory).values({
    userId: params.userId,
    direction: params.direction,
    size: params.size,
    inputText: params.inputText.slice(0, 5000),
    outputText: params.outputText.slice(0, 5000),
  });
}

export async function getTranslationHistoryForUser(
  userId: number,
  limit = 20
): Promise<typeof translationHistory.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(translationHistory)
    .where(eq(translationHistory.userId, userId))
    .orderBy(sql`createdAt DESC`)
    .limit(limit);
}

export async function getAllUsersWithTranslations(): Promise<
  { userId: number; name: string | null; email: string | null; count: number }[]
> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.execute(
    sql`SELECT u.id AS userId, u.name, u.email, COUNT(t.id) AS cnt
        FROM users u
        JOIN translation_history t ON t.userId = u.id
        GROUP BY u.id, u.name, u.email
        ORDER BY cnt DESC`
  );
  return ((rows[0] as unknown) as any[]).map((r: any) => ({
    userId: Number(r.userId),
    name: r.name,
    email: r.email,
    count: Number(r.cnt),
  }));
}
