import { and, eq } from "drizzle-orm";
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
  await db
    .insert(ipUsage)
    .values({ ipHash: hash, usageDate: today, translationCount: 1 })
    .onDuplicateKeyUpdate({ set: { translationCount: db.$count(ipUsage) } });

  // Use raw SQL increment to avoid race conditions
  await db.execute(
    `INSERT INTO ip_usage (ipHash, usageDate, translationCount)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE translationCount = translationCount + 1`
    // @ts-expect-error drizzle execute accepts array params
    , [hash, today]
  );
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

export async function incrementUserUsage(userId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const month = currentBillingMonth();
  await db.execute(
    `INSERT INTO user_usage (userId, billingMonth, translationCount)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE translationCount = translationCount + 1`
    // @ts-expect-error drizzle execute accepts array params
    , [userId, month]
  );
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
