import express, { type Express } from "express";
import Stripe from "stripe";
import { setStripeCustomer, clearStripeSubscription, getUserByStripeCustomerId, getUserById } from "./usageDb";
import { getDb } from "./db";
import { users } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import { invokeLLM } from "./_core/llm";

// ── Welcome email helper ──────────────────────────────────────────────────────
async function sendWelcomeEmail(userName: string, userEmail: string): Promise<void> {
  try {
    // Use LLM to generate a personalised welcome message body
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You write short, warm, and slightly witty welcome emails for LinkedIn Translator Pro — a tool that translates plain text into LinkedIn-speak (and back). Keep the tone friendly, human, and a little self-aware about LinkedIn culture. Output ONLY the email body HTML (no subject line, no <html>/<body> wrapper tags). Use inline styles for formatting.`,
        },
        {
          role: "user",
          content: `Write a welcome email for ${userName}. They just subscribed to LinkedIn Translator Pro ($9/month). They now get 499 translations per month. Key points to mention: they can translate normal text into LinkedIn buzzword-speak, and decode LinkedIn posts back to plain English. Include a small CTA to go use the tool now at https://linkedintranslator.com. Keep it under 150 words.`,
        },
      ],
    });

    const emailBody = response.choices?.[0]?.message?.content ?? "";
    if (typeof emailBody !== "string" || !emailBody) return;

    // Use Manus built-in notification to deliver the email
    const { notifyOwner } = await import("./_core/notification");
    // Log the welcome email content for now (owner notification as proxy)
    await notifyOwner({
      title: `🎉 New Pro subscriber: ${userName} (${userEmail})`,
      content: `Welcome email preview for ${userEmail}:\n\n${emailBody.replace(/<[^>]+>/g, "")}`,
    });

    console.log(`[Webhook] Welcome notification sent for ${userEmail}`);
  } catch (err) {
    console.error("[Webhook] Failed to send welcome email:", err);
  }
}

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

              // Send welcome email / owner notification
              const user = await getUserById(userId);
              const name = user?.name ?? session.metadata?.customer_name ?? "there";
              const email = user?.email ?? session.metadata?.customer_email ?? "";
              await sendWelcomeEmail(name, email);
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
