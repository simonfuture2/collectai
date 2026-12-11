# Beta tester page + card shop beta outreach

## 1. New page: "Become a Beta Tester"
A public page at `/beta-testers` aimed at people searching for new apps to try (e.g. "beta tester apps", "test new apps", "new app beta", "become an app tester").

- Title and heading built around "Become a Beta Tester — Try New Card Scanning App Early"
- What testers get: the existing Beta Founder offer already shown in the homepage banner (same wording, same numbers, pulled from one place)
- Two clear paths:
  - Web: "Join the beta free" → sign-up, then lands on a free price scan
  - Android: Google Play closed-test opt-in link, then the Play Store link
- Short "what we ask of testers" list (scan a few cards, send feedback) and a few common questions (is it free, which phones, how to leave)
- Uses the real live-scanning screenshots and promo video
- Linked from homepage, FAQ, footer and the beta banner; added to the sitemap
- Before writing copy, check Semrush for which beta/tester searches have real demand and use the best one in the title

## 2. New sequence: Card Shop Beta Promotion
A new cold sequence in the existing sequence engine, for card shop leads only.

Offer: 90 days free Pro + 100 free scan credits.

- Step 1 (no links, under 120 words, one question): introduce MyCollectAI, mention the 90-day Pro + 100 credits beta offer, ask if they'd like to try it
- Step 2 (2+ days later, one link): the shop's personal claim link
- Step 3 (short final nudge, one link)
- All existing rules apply: weekday 8:30–17:00 recipient time, 50/day cap, stops on reply/unsubscribe/bounce/sign-up/suppression, unsubscribe line and Baltimore mailing address, steps 2+ need approval until 20 unedited approvals
- Copy is shown to you as a test before anything sends

## 3. Claiming the shop offer
- Each enrolled shop gets a unique claim link: `/beta-shops?code=XXXX`
- The page explains the offer and routes to sign-up (or sign-in), then claims
- On claim (once per shop code, once per account): Pro access for 90 days and 100 scan credits added; recorded on the lead as "beta claimed", which also stops the sequence
- Admin → Beta shows claimed shops and when their 90 days end

## Technical details
- Page config added to `src/lib/scannerPages.ts`-style list (or a sibling `betaPage` config) so routes/nav/footer/sitemap stay in one list; sign-up uses existing `/auth?mode=signup&next=...`
- Offer constants (90 days, 100 credits) in new `src/lib/betaShopOffer.ts` with tests; SQL mirror `beta_shop_claim(code)` security-definer function: checks code exists and unused, user email confirmed, sets Pro-until via a `billing_source='beta_shop'` marker (never touching Stripe-billed plans), adds credits atomically
- New table `beta_shop_codes` (lead_id, code, claimed_by, claimed_at), RLS: admins read; claims only via the function
- Sequence row + steps seeded into `agent_sequences`/`agent_sequence_steps`, `pickLane('cold')`; step rules validated by `sequenceRules.ts`
- Stop trigger: claim sets lead stage so existing stop rules end enrollment
- Tests: claim grants 90 days + 100 credits, second claim rejected, Stripe Pro users not overwritten

## Optional ideas
- Shop leaderboard of beta feedback
- In-app "Report a bug" button for testers
