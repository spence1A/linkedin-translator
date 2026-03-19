import Stripe from "stripe";
import { createConnection } from "mysql2/promise";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-02-25.clover",
});

const customerId = "cus_UArrVXJGbfopv4";

async function main() {
  // 1. Look up the customer's subscriptions in Stripe
  console.log(`Looking up subscriptions for customer: ${customerId}`);
  const subscriptions = await stripe.subscriptions.list({
    customer: customerId,
    limit: 10,
  });

  console.log(`Found ${subscriptions.data.length} subscription(s):`);
  for (const sub of subscriptions.data) {
    console.log(`  - ID: ${sub.id} | Status: ${sub.status} | Created: ${new Date(sub.created * 1000).toISOString()}`);
  }

  const activeSub = subscriptions.data.find(
    (s) => s.status === "active" || s.status === "trialing"
  );

  if (!activeSub) {
    console.log("No active subscription found. Checking all statuses...");
    console.log(JSON.stringify(subscriptions.data.map(s => ({ id: s.id, status: s.status })), null, 2));
    return;
  }

  console.log(`\nActive subscription: ${activeSub.id}`);

  // 2. Update the database
  const db = await createConnection(process.env.DATABASE_URL);

  const [rows] = await db.execute(
    "SELECT id, name, email, stripeCustomerId, stripeSubscriptionId FROM users WHERE id = 1"
  );
  console.log("Current user row:", rows[0]);

  await db.execute(
    "UPDATE users SET stripeCustomerId = ?, stripeSubscriptionId = ? WHERE id = 1",
    [customerId, activeSub.id]
  );
  console.log(`\n✅ Updated user 1 (Spencer Lowder) with:`);
  console.log(`   stripeCustomerId: ${customerId}`);
  console.log(`   stripeSubscriptionId: ${activeSub.id}`);

  const [updated] = await db.execute(
    "SELECT id, name, email, stripeCustomerId, stripeSubscriptionId FROM users WHERE id = 1"
  );
  console.log("Updated user row:", updated[0]);

  await db.end();
}

main().catch(console.error);
