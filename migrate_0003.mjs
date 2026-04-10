import { createConnection } from "mysql2/promise";
import { readFileSync } from "fs";

const url = process.env.DATABASE_URL;
if (!url) { console.error("No DATABASE_URL"); process.exit(1); }

const conn = await createConnection({ uri: url, ssl: { rejectUnauthorized: false } });

try {
  console.log("Applying migration 0003...");
  await conn.execute(`ALTER TABLE \`bs_comments\` MODIFY COLUMN \`verificationStatus\` enum('unverified','verified','rejected') NOT NULL DEFAULT 'unverified'`);
  console.log("✓ Modified verificationStatus enum");
  await conn.execute(`ALTER TABLE \`bs_comments\` ADD COLUMN IF NOT EXISTS \`commenterLinkedinUrl\` text`);
  console.log("✓ Added commenterLinkedinUrl column");
  console.log("Migration 0003 complete.");
} catch (e) {
  console.error("Migration error:", e.message);
} finally {
  await conn.end();
}
