// This script uses the LIVE Stripe key to look up the subscription
// We pass the live key as an env var: STRIPE_LIVE_KEY=sk_live_... node scripts/find-subscription.mjs
import Stripe from "stripe";

const liveKey = process.env.STRIPE_LIVE_KEY || process.env.STRIPE_SECRET_KEY;
const stripe = new Stripe(liveKey, {
  apiVersion: "2026-02-25.clover",
});

const customerId = "cus_UArrVXJGbfopv4";
const subscriptionItemId = "si_UArrMOFmROdSVa";

async function main() {
  console.log("Looking up subscriptions for customer:", customerId);
  
  // List all subscriptions for this customer
  const subscriptions = await stripe.subscriptions.list({
    customer: customerId,
    limit: 10,
  });

  console.log(`Found ${subscriptions.data.length} subscription(s):`);
  for (const sub of subscriptions.data) {
    console.log(`  sub_id: ${sub.id} | status: ${sub.status} | created: ${new Date(sub.created * 1000).toISOString()}`);
    for (const item of sub.items.data) {
      console.log(`    item_id: ${item.id}`);
    }
  }
}

main().catch(console.error);
