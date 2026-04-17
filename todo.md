# LinkedIn Translator TODO

- [x] Set up LinkedIn-inspired design system (blue/white, Inter font, professional typography)
- [x] Build landing page header with logo and tagline
- [x] Build bidirectional translation interface with 'Normal Text' and 'LinkedIn Speak' text areas
- [x] Add Translate button (Normal → LinkedIn)
- [x] Add Reverse Translate button (LinkedIn → Normal)
- [x] Add Copy to clipboard functionality
- [x] Add example translations section on landing page
- [x] Wire up LLM backend translation procedure (tRPC)
- [x] Ensure responsive design (mobile + desktop)
- [x] Write vitest tests for translation procedure

## Monetization

- [x] Add Stripe integration
- [x] Add DB schema: ip_usage table (guest tracking), user_usage table, Stripe columns on users
- [x] Server: enforce 5 free translations for guests (by IP, per day)
- [x] Server: enforce 10 free translations for logged-in free users (lifetime)
- [x] Server: enforce 499 translations/month for subscribers
- [x] Server: Stripe checkout session creation procedure
- [x] Server: Stripe webhook handler for subscription events (checkout.session.completed, subscription.deleted/updated, invoice.payment_failed)
- [x] Server: subscription status check procedure
- [x] Server: billing portal procedure (manage subscription)
- [x] Frontend: usage counter / remaining translations indicator with progress bar
- [x] Frontend: login wall modal after 5 guest uses
- [x] Frontend: upgrade/paywall modal for logged-in users who hit their limit
- [x] Frontend: pricing banner section for non-subscribers
- [x] Frontend: header shows Upgrade button or Pro badge + manage billing
- [x] Frontend: success/cancel URL handling after Stripe checkout
- [x] Write tests for usage enforcement logic (13 tests passing)

## New Features (Round 2)

- [x] Upload gym bro images to CDN
- [x] Fix DB bug: user_usage INSERT ON DUPLICATE KEY UPDATE
- [x] Update guest free limit to 5 (confirmed)
- [x] Add Small/Medium/Large size selector to translation interface
- [x] Update LLM prompts to respect size parameter
- [x] Build loading animation overlay with random gym bro image + funny quote
- [x] Update tests for size parameter (16 tests passing)

## Round 3 Changes

- [x] Keep guests at 5 free/day, give logged-in users 20 free translations
- [x] Remove Stripe upgrade modal / paywall — replace with "Subscription coming soon" message
- [x] Remove pricing banner section
- [x] Remove Upgrade button from header
- [x] Add share-to-tweet button after translation result appears
- [x] Add more funny loading quotes for gym bro animation (25 to-LinkedIn, 20 from-LinkedIn)

## Round 4 Changes

- [x] Add branded mobile divider showing LinkedInTranslator.com between the two translation panels

## Round 5 Changes

- [x] Compact mobile layout: minimal padding, auto-growing textareas, tighter divider
- [x] Make Small output much shorter (1-2 sentences) so it fits in one screenshot

## Round 6 Changes

- [x] Tighten all size outputs: Small ~120 chars, Medium ~450 chars, Large max 900 chars

## Round 7: Stripe Live Integration

- [x] Add Stripe live keys via webdev_request_secrets (keys already configured)
- [x] Re-enable upgrade modal in Home.tsx with Stripe checkout button
- [x] Rename billing router to stripe for consistency
- [ ] Test checkout flow with test card 4242 4242 4242 4242
- [ ] Verify webhook receives events

## Debug: Stripe Integration

- [x] Fix: Upgrade modal not appearing when free limit is reached (replaced plain Error with TRPCError)

## Debug: Stripe Checkout Errors

- [x] Add error handling and logging to Stripe checkout procedure
- [x] Fix: FREE_LIMIT_REACHED error message leaking to user instead of showing modal (TRPCError now properly propagates)
- [x] Add persistent "Subscribe" button in header that's always visible for logged-in users
- [x] Subscribe button opens upgrade modal for free users

## Round 8: Account & Subscription Management

- [x] Add account dropdown showing plan status, usage balance, and user info
- [x] Add "Manage Billing / Cancel" button that opens Stripe billing portal
- [x] Show crown icon in header button when user is subscribed (Pro badge)
- [x] Show remaining translations for the month for Pro users in dropdown
- [x] Fix: Account dropdown shows "Manage Billing" for Pro users and "Upgrade to Pro" for free users
- [x] Add Sign out option in account dropdown

## Bug: Subscription Not Reflecting After Checkout

- [x] Check DB: does the user row have stripeCustomerId / stripeSubscriptionId set?
- [x] Check webhook logs for checkout.session.completed event
- [x] Root cause: STRIPE_WEBHOOK_SECRET was set to test key, not live key → 400 signature errors
- [x] Secondary bug: subscriptionStatus query was calling clearStripeSubscription() on any API error (including test/live key mismatch), wiping the subscription ID on every page load
- [x] Fix: updated subscriptionStatus to only clear on confirmed terminal statuses or resource_missing with live key
- [x] Fix: updated STRIPE_WEBHOOK_SECRET to live webhook signing secret via Payment settings
- [x] Manually backfilled Spencer's subscription (cus_UArrVXJGbfopv4 / sub_1TCW7rReejR7ewkVdGAwjfFa)

## Round 9: Free Tier & Welcome Email

- [ ] Change free tier from 10/month (with reset) to 5 lifetime translations (no reset)
- [ ] Update usage.status procedure to reflect new lifetime limit logic
- [ ] Remove monthly reset logic from usage tracking
- [ ] Update UI copy: "5 free translations" instead of monthly language
- [ ] Send welcome email when checkout.session.completed webhook fires
- [ ] Design welcome email with plan details and translation count

## Round 9b: SEO Improvements

- [ ] Add full meta tags: title, description, keywords, canonical URL
- [ ] Add Open Graph tags (og:title, og:description, og:image, og:url)
- [ ] Add Twitter Card meta tags
- [ ] Add JSON-LD structured data (WebApplication schema)
- [ ] Add sitemap.xml
- [ ] Add robots.txt
- [ ] Update page title to be descriptive and keyword-rich
- [ ] Add meta viewport and charset if missing

## Round 10: Split-Pane Translator Layout

- [ ] Redesign translator section: input left, output right on desktop (lg:grid-cols-2)
- [ ] Output panel shows translated text inline as soon as translation completes
- [ ] Both panels same height, scrollable independently
- [ ] Copy button on output panel
- [ ] Mobile: stacked vertically (input then output)

## Round 11: Cost Optimization & Output Cap

- [x] Identify current LLM model in use (was gemini-2.5-flash with 32k tokens + thinking budget)
- [x] Switch to gemini-1.5-flash-8b with max_tokens=800 (est. $0.001-0.005 per 100 translations)
- [x] Add 3000-character hard cap on translated output (server-side .slice(0,3000) + prompt instruction)
- [x] Add frontend warning when output approaches/exceeds 3000 chars (amber at 2500, red at 3000)

## Bug: toLinkedIn prompt loses the core fact

- [x] Fix: rewrote toLinkedIn prompt with explicit RULE #1, bad/good examples, and instruction to name the actual event in the opening hook

## Round 12: LinkedIn Button, Example Prompts & UTM Tracking

- [x] Add "Post to LinkedIn" button on output panel (opens shareArticle URL in new tab)
- [x] Add example prompt chips on input panel (clickable, pre-fills the input)
- [x] UTM tracking link generated for X sharing

## Round 13: Analytics & Re-engagement Email

- [ ] Query DB: total users, signed-in users, users who translated, users who upgraded
- [ ] Analyze conversion funnel: visitor → sign-in → first translation → Pro upgrade
- [ ] Identify dormant segment: signed in but 0 translations or 0 upgrades
- [ ] Build re-engagement email feature for dormant users

## Round 14: Conversion Funnel - Sign-in Gate

- [x] Change anonymous free limit from 5 to 1 translation
- [x] After anonymous user's 1st translation completes, show Google sign-in nudge modal ("Want 4 more free translations?")
- [x] When anonymous user tries to translate again, show login wall modal ("That's your 1 free translation")
- [x] When signed-in free user hits 5-translation limit, show Pro upgrade modal
- [x] Update hero copy to reflect new "1 free, sign in for 4 more" messaging
- [x] Update usage bar copy to reflect new limits

## Round 15: Google AI Studio Integration

- [ ] Add GOOGLE_AI_API_KEY secret
- [ ] Rewrite LLM helper to use Google AI Studio (Gemini 1.5 Flash) directly
- [ ] Keep Manus built-in as fallback if Google key not set
- [ ] Verify translation quality with new model

## Round 16: Prompt Quality & Example Chips

- [x] Fix S/M/L size enforcement in prompts (model not respecting limits)
- [x] Add more humor/wit to toLinkedIn prompt while keeping core fact intact
- [x] Replace 6 example chips with 9 funnier, shorter examples
- [x] Keep example chips compact (no expand/show more)

## Round 17: Examples Section & Tone Tuning

- [x] Adjust Small size prompt: 2-3 sentences instead of 1, slightly more believable
- [x] Dial back humor: dry/deadpan parody rather than cartoonish
- [x] Reduce input chips from 9 to 4
- [x] Replace 3-example See it in action section with 9 hardcoded funny before/after examples
- [x] Remove expand/collapse from example cards (show full post always, no truncation)

## Round 18: Bite-sized Examples

- [x] Shorten all 9 example LinkedIn outputs to 3-5 lines max (keep dry humor)

## BS Detector Feature

- [x] DB schema: linkedin_profiles (cache), job_entries, bs_comments, comment_votes
- [x] LinkedIn scraper: Puppeteer-based, only triggered by verified (Google OAuth) users
- [x] tRPC: getProfile, getComments, addComment, voteComment, verifyComment
- [x] Google OAuth required to comment — non-Google users prompted to re-auth
- [x] Comment relationship type: "same company" or "different company / worked alongside"
- [x] Commenter verification: paste own LinkedIn URL → scrape → check date overlap → award blue checkmark
- [x] Display name: anonymous (initials shown as placeholder)
- [x] Logged-out visitors: see blurred preview of comments, prompted to sign in for full view
- [x] BS Detector page at /bs-detector with search bar
- [x] Profile view: work history entries with comment threads per job
- [x] Credibility vote per comment (Accurate / Exaggerated)
- [x] Nav link to BS Detector in header

## BS Detector Fixes

- [x] Redesign BS Detector: replace scraping with manual profile + job entry creation
- [x] Add step-by-step explainer section to BS Detector page (red theme)
- [x] Add tRPC procedures for manual profile creation and job entry management

## Round 19: How It Works Redesign

- [x] Redesign BS Detector "How it works" section: alternating left/right bubbles with icons, professional styling

## Round 20: Compact How It Works + Auto-Scrape

- [x] Compact How It Works to horizontal left-to-right step row (less vertical space)
- [ ] Wire in RapidAPI key (Fresh LinkedIn Profile Data) for auto-scraping work experience
- [ ] Add auto-populate button on BS Detector profile view

## Round 21: Inverted Pyramid Layout + Free API

- [x] Redesign How It Works: 3 steps centered on top row, 2 steps centered on bottom row (inverted pyramid)
- [x] Research and identify free LinkedIn profile scraping API

## Round 22: Apify Auto-Scrape Integration

- [x] Test Apify API key with LinkedIn profile scraper
- [x] Add APIFY_API_KEY secret to project
- [x] Build scrapeLinkedInProfile tRPC procedure using Apify
- [x] Add "Auto-populate from LinkedIn" button to BS Detector profile view

## Round 23: LinkedIn-style Job Entry Cards

- [x] Redesign JobEntrySection to match LinkedIn experience layout: company logo, bold title, company/dates on separate lines, description as proper paragraphs

## Round 24: Emoji + Mobile Fix

- [x] Add 💩 emoji to BS Detector page title and nav link
- [x] Fix How It Works section: mobile-friendly layout (stack vertically on small screens)

## Round 25: Admin Verification + Comment Flow Fixes

- [ ] Comment form: require Google OAuth — show sign-in prompt if not logged in with Google
- [ ] Comment form: add "Your LinkedIn URL" field with privacy note ("kept private, used only for verification")
- [ ] Comment form: only show "Your company at the time" field when relationship = "different company"
- [ ] DB: add commenter_linkedin_url column to bs_comments table
- [ ] Admin panel at /admin/bs-detector (owner only): list all comments with commenter name, LinkedIn URL, job entry, comment text, verification status
- [ ] Admin: approve/reject verification button per comment (marks comment as verified/rejected)
- [ ] Admin: show all profiles that have been reviewed
- [ ] Add admin route to App.tsx (owner-only guard)
- [ ] Voting (accurate/exaggerated) also requires Google login — show sign-in prompt if not logged in

## Round 26: BS Detector UX Improvements

- [x] Text search: as user types a name, show matching profiles already in DB as suggestions
- [x] Fix "Join LinkedIn" bug: Apify scrape returns wrong name, update scraper to save correct fullName
- [x] Show comment count badge on each job entry card (before expanding)
- [x] Hide Auto-populate button when profile already has job entries
- [x] Add back button to BS Detector page (returns to home)
- [x] Add funny branding copy on BS Detector page tying into LinkedIn Translator
- [x] Add muscly guy search image to the search/empty state section
- [x] Admin: show commenter email + user info in comment list (highlighted blue box)
- [x] Admin: add Translation History tab with per-user drill-down

## Round 27: Mobile Fixes + Auth Bug
- [x] Fix Jonah Moreno's name in DB (updated to "Jonah Moreno" directly in DB)
- [x] Fix mobile BS Detector: AddJobEntryForm grid now stacks on mobile (grid-cols-1 sm:grid-cols-2)
- [x] Fix Experience header wrapping on mobile (flex-wrap)
- [x] Add empty-state prompt on BS Detector profile view: rich CTA with Auto-populate + Add manually + Sign in buttons
- [x] Add collapsed-state comment CTA on each job entry card ("Add a comment about this role" / "See N comments · Add yours")
- [ ] OAuth redirect URI permission denied: platform-level issue — custom domain needs to be registered in Manus OAuth portal settings (not a code fix)

## Round 28: Admin Role Bug Fix
- [x] Investigated: upsertUser was setting role='admin' in both INSERT values AND ON DUPLICATE KEY UPDATE set, causing every sign-in to re-escalate any user whose openId matched OWNER_OPEN_ID (including 365 duplicate ghost rows)
- [x] Fixed root cause in server/db.ts: role is now only set on INSERT, never overwritten on UPDATE
- [x] Demoted 287 non-owner admins back to 'user' role in DB (only Spencer Lowder id=1 remains admin)

## Round 29: DB Cleanup + Admin User Management
- [x] Deleted 455 ghost/duplicate user rows (no email, id != 1) — 93 real users remain
- [x] Applied unique constraint on users.openId directly to DB (was in schema but never enforced)
- [x] Added listAllUsers() and updateUserRole() helpers to server/db.ts
- [x] Added admin.listAllUsers and admin.updateUserRole procedures to routers.ts
- [x] Built Users tab in AdminBsDetector: shows all users with email, last seen, role badge, Make Admin / Demote buttons

## Round 30: Fix Admin-Only Error
- [x] Fixed bsDetector admin procedures (adminGetAllComments, adminVerifyComment, adminRejectComment) to use role check instead of openId check
- [x] Fixed admin router procedures in routers.ts (listUsersWithHistory, getUserHistory) to use role check instead of openId check
