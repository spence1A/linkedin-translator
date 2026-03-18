import express, { type Express } from "express";
import Stripe from "stripe";
import { setStripeCustomer, clearStripeSubscription, getUserByStripeCustomerId } from "./usageDb";
import { getDb } from "./db";
import { users } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
  apiVersion: "2026-02-25.clover",
});

export function registerStripeWebhook(app: Express) {
  app.post(
    "/api/stripe/webhook",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      const sig = req.headers["stripe-signature"];
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

      let event: Stripe.Event;

      try {
        if (!webhookSecret || !sig) {
          throw new Error("Missing webhook secret or signature");
        }
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } catch (err) {
        console.error("[Webhook] Signature verification failed:", err);
        res.status(400).send(`Webhook Error: ${(err as Error).message}`);
        return;
      }

      // Handle test events
      if (event.id.startsWith("evt_test_")) {
        console.log("[Webhook] Test event detected, returning verification response");
        res.json({ verified: true });
        return;
      }

      console.log(`[Webhook] Event: ${event.type} | ID: ${event.id}`);

      try {
        switch (event.type) {
          case "checkout.session.completed": {
            const session = event.data.object as Stripe.Checkout.Session;
            const userId = parseInt(session.metadata?.user_id ?? session.client_reference_id ?? "0");
            const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
            const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;

            if (userId && customerId && subscriptionId) {
              await setStripeCustomer(userId, customerId, subscriptionId);
              console.log(`[Webhook] Subscription activated for user ${userId}`);
            }
            break;
          }

          case "customer.subscription.deleted":
          case "customer.subscription.updated": {
            const subscription = event.data.object as Stripe.Subscription;
            const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
            const user = await getUserByStripeCustomerId(customerId);

            if (user) {
              if (subscription.status === "active" || subscription.status === "trialing") {
                await setStripeCustomer(user.id, customerId, subscription.id);
              } else {
                await clearStripeSubscription(user.id);
                console.log(`[Webhook] Subscription deactivated for user ${user.id}, status: ${subscription.status}`);
              }
            }
            break;
          }

          case "invoice.payment_failed": {
            const invoice = event.data.object as Stripe.Invoice;
            const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
            if (customerId) {
              const user = await getUserByStripeCustomerId(customerId);
              if (user) {
                await clearStripeSubscription(user.id);
                console.log(`[Webhook] Payment failed, subscription removed for user ${user.id}`);
              }
            }
            break;
          }

          default:
            console.log(`[Webhook] Unhandled event type: ${event.type}`);
        }
      } catch (err) {
        console.error("[Webhook] Error processing event:", err);
      }

      res.json({ received: true });
    }
  );
}
