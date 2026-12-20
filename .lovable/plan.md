# Printed-text matching for live Price Check

## Goal and scope
Make the result and every candidate agree with the printed card text. Use Gemini only to read the photo, PriceCharting/SportsCardsPro for identities and prices, and the existing analysisEngine.ts for full analysis.

Change only the matching/extraction helpers, Price Check handler, live result integration and CardSheet, their shared types/helpers and focused tests. Do not redesign or change ResultsStrip, ReviewSheet, Scan.tsx or Add to Collection. The tray and review sheet already format money with two decimals; leave their files unchanged.

## Confirmed starting points
- The stored catalog currently contains 87,955 Pokémon rows across 765 console names; other games need the live fallback when no stored category exists.
- The catalog search currently searches name tokens before applying a category score, rather than restricting results to the identified game. The live fallback does not reject other games.
- Matching currently penalizes different numbers rather than excluding them, and selects the highest-scoring candidate automatically.
- The extraction prompt currently requires both name and number to be readable. This must be adjusted to allow the requested partial matches while retaining the rejection rules for backs, non-cards and poor photos.
- price_checks already has identification and candidates JSON, selected_product_id and selected_prices. Use these existing fields for the audit record; no schema change is needed.

## 1. Extract printed facts only
Update the shared scan prompt, schema and typed reading to return:
`game, name, collector_number, set_total, set_code, set, variant, language, slab`.

Use an empty string for unreadable text. Split printed fractions such as 110/182 into collector_number and set_total. Preserve alphanumeric collector numbers. Never infer a set name, code, total or finish from the artwork or likely identity. Keep the existing photo classification and rejection messages. A readable name with unreadable number, or a readable number with unreadable name, may continue to partial matching; neither readable stops before lookup.

Keep the existing Gemini model/provider path unchanged. Adapt legacy number-shaped consumers at the boundary rather than changing unrelated callers.

## 2. Restrict every lookup to the game
Create an explicit game/category/console-family map, using stored console_name values for catalog categories and validated console-family rules for live results. Unknown game means no unrestricted lookup.

Use game-scoped catalog queries before limiting results. When a number is available, search within that game by number first, then require normalized full-name agreement when a name was read. Normalize case, accents, apostrophes and number padding without matching isolated name words.

For live fallback, include the game category in the supported search request and reject every result whose console belongs to another game. Keep PriceCharting versus SportsCardsPro selection correct. Do not assume the external API supports a category parameter without confirming its supported request shape during implementation; local game filtering is mandatory regardless.

Apply the same constraints to follow-up search and selection for this price check, not just the initial scan. Preserve unrelated callers of the shared catalog helper with an opt-in strict matching context.

## 3. Explicit match levels
- **EXACT:** same game, normalized full name and collector number. Prices may be shown from that product's stored/live ladder.
- **PARTIAL:** same game, one identity field agrees and the other was unreadable. Conflicting readable names or numbers never qualify. Show “Which one is yours?” with no prices until the user confirms a candidate.
- **NONE:** no qualifying candidate. Show “I couldn't find this card. Try again with better light.” with the existing retry interaction. Nothing remains in the tray.

Hold partial results outside the tray until confirmation, so neither the tray nor its totals can silently use the first candidate. On confirmation, persist the choice and then feed the normal result into the existing tray. Keep the original PARTIAL extraction match level in the audit record, alongside confirmation status; a tap does not rewrite what Gemini read.

## 4. Finishes and option pictures
Only offer finishes of the same name/number/set printing. When the number was unreadable, also offer same-name printings from other sets. If only the number was readable, partial candidates must share that number within the identified game.

Use set-aware grouping so equal names and numbers from different sets are not treated as the same photographed printing.

Each option shows its finish badge and set/number text. Display a denominator only when known from printed text for that printing or verified price data; never copy it to another set or invent it.

**Your picture choice:** finishes of the same printing use the photo just taken, explicitly as your scan rather than a reference image. Other printings use set and number text only. Remove the empty grey thumbnail areas; do not add an image provider or generated card artwork.

If a finish was read, prefer only that matching finish as the main result. Never silently substitute Normal for a read Reverse Holo. If no finish was read, prefer Normal when available and put the picker first with “Is your card shiny all over, or just the background?” If Normal or the read finish is unavailable, ask for confirmation rather than labeling another finish as it.

Tapping an option updates the main identity, finish badge, PriceCharting attribution and price ladder together, using the chosen product's prices only.

## 5. Price display and audit
Format CardSheet prices with exactly two decimals, including option prices and sealed/chase values displayed there. Hide unavailable PSA 9, PSA 10 and BGS 10 tiles rather than showing dashes or estimates. Partial results show no ladder or price-based buy offer before confirmation.

Save extracted fields and match level in identification JSON, keep eligible candidates in candidates, and save the chosen PriceCharting id and ladder in the existing selected fields. Record NONE attempts with no selected product/prices for mismatch auditing; do not add a tray tile. Preserve lab behavior, ownership checks, limits, credits and existing photo rejection logging.

## Technical changes
- supabase/functions/_shared/scanRejection.ts and adjacent tests: extraction schema and partial-read gate.
- supabase/functions/price-check/index.ts and ranking.ts with tests: strict matching, finish selection, audit persistence and constrained follow-up actions.
- supabase/functions/_shared/pricecharting.ts: opt-in game-scoped candidate search and existing cache/throttled live helpers; no global behavior change to collection or analysis consumers.
- src/pages/LiveScan.tsx: pending partial confirmation and NONE retry handling without changing capture behavior.
- src/components/live/CardSheet.tsx, types.ts and necessary existing candidate/price helpers: finish labels, chosen-picture treatment, missing-rung hiding and confirmation state.
- Keep analysisEngine.ts and the full-analysis call chain untouched.

## Verification
Add focused tests for cross-game exclusion, wrong-number exclusion, full-name normalization, exact/partial/none rules, missing fields, set-aware grouping, finish preference, two-decimal formatting, absent grade values and constrained follow-up selection.

Check the running signed-in scanner with controlled responses: normal versus reverse holo, missing number, missing name, NONE, and cross-game candidates. Confirm partial results have no price or tray total until picked, NONE adds nothing, and picking a finish swaps identity and ladder together. Verify existing tray/review formatting without editing them.

Exercise the deployed function with representative price data and owned test photos where available. Distinguish real service checks from mocked browser checks; do not spend credits or create collection cards for the test. Read the build check after the final changes, run the relevant tests, then deploy only the changed function and commit the scoped work.
