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
