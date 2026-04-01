/**
 * Stripe product / price definitions for LinkedIn Translator.
 * The price is created dynamically at checkout if no price ID is configured.
 */
export const PLANS = {
  pro: {
    name: "LinkedIn Translator Pro",
    description: "499 translations per month",
    amount: 900, // $9.00 in cents
    currency: "usd",
    interval: "month" as const,
    translationsPerMonth: 499,
  },
} as const;

/** Free quota for anonymous guests (per IP per day) — just 1 to hook them, then sign-in gate */
export const GUEST_FREE_LIMIT = 1;

/** Free quota for logged-in users who have NOT subscribed (lifetime total, no reset) */
export const USER_FREE_LIMIT = 5;

/** Translations included per month for Pro subscribers */
export const PRO_MONTHLY_LIMIT = 499;
