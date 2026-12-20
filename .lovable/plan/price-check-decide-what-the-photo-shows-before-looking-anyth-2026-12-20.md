# Price Check: decide what the photo shows before looking anything up

## What changes for the person scanning

After a shutter tap, the photo is first judged: is it a card front, a slab front, a card back, several cards, or no card at all, and can the name and number actually be read? Only a readable card front or slab front goes on to the price lookup. Anything else stops there, shows one big friendly line inside the frame with a single "Try again" button, and adds nothing to the tray.

Messages (exactly as you wrote them):

| Reason | Text in the frame |
|---|---|
| card_back | That's the back. Flip it over and try again. |
| not_a_card | I can't see a card. Put the card inside the box. |
| multiple_cards | One card at a time, please. |
| blurry | Too blurry. Hold still and try again. |
| glare_on_text | Too shiny. Tilt the card away from the light. |
| card_cut_off | Move back so the whole card fits in the box. |
| too_dark | Too dark. Turn on the flash or find more light. |

## Steps

1. **New first step in price-check.** Replace the "Identify the trading card in this photo" prompt with a classify-then-read prompt that returns strict JSON: `image_type`, `quality` (blurry, glare_on_text, card_cut_off, too_dark), `readable`, and `card` (or null). The prompt includes your sentence word for word: "Only fill 'card' with text you can actually read on this image. Never name a card from a card back, a hand, a table or a blank surface. If you cannot read the name AND the number, set readable to false."
2. **No more guessed alternates.** "alternates" is removed from the request and from the reply handling; only the single read card is used for the lookup. Candidate ranking itself is untouched.
3. **Temperature 0, same prompt on both routes.** The direct Google call and the Lovable AI Gateway fallback both receive the same prompt, the same response schema and temperature 0. Other features that read photos keep their current settings.
4. **Early stop.** If `image_type` is not card_front or slab_front, or `readable` is false, the function returns `{ rejected: true, reason }` straight away: no stored-list search, no live PriceCharting call, no row in price_checks.
5. **Reason choice.** One reason per rejection, in this order: not_a_card, multiple_cards, card_back, then (for an unreadable front) card_cut_off, too_dark, blurry, glare_on_text.
6. **Live scanner screen.** A rejection shows the message large inside the frame with one "Try again" button; the loading placeholder is removed so the tray is unchanged, no beep, no gold "found" state. "Try again" returns to the normal aiming state. Nothing else on the screen changes.
7. **Rejection log.** New `scan_events` table: user, image type, the four quality flags, readable, reason, time. People can see only their own rows; only the backend can write. Admin test-lab runs are not logged, matching how they already skip price-check history.
8. **Tests.** Small tests for the rejection rule (every image type, each quality flag, readable true/false, the order above) and for the message table, next to the existing price-check tests. Then a signed-in check of the live scanner with a mocked rejection for each reason, confirming the text, the single button and an unchanged tray.

## Things I had to decide — tell me if you want them different

- **"Fields from Prompt 3":** Prompt 3 hasn't arrived yet, so `card` keeps today's fields (name, number, set, year, language, variant, game, slab). Prompt 3 can extend them.
- **Model:** you wrote "keep gemini-2.5-flash", but price-check currently runs on gemini-3.5-flash (my audit named the wrong version). The plan leaves the model as it is today and changes nothing there.
- **Unreadable front with no quality flag set:** your list has no message for this. I'd show "I couldn't read that card. Move closer and try again." (my wording).
- **Hourly and daily limits:** today they count saved price checks. Since rejections no longer save one, rejected scans would be unlimited free AI calls. I'd count rejections from `scan_events` toward the same 100/hour and 400/day limits.
- **Other screens using price check** (desktop upload, Pack Rip, demo import, the admin lab): they aren't edited. A rejected photo reaches them as an ordinary error carrying the same friendly sentence, which they already display.

## Technical details

- `supabase/functions/_shared/gemini.ts`: `geminiVisionJson` gains optional `temperature` and `responseSchema`; direct route sets `generationConfig.temperature` and `responseSchema`, gateway route sets `temperature` and `response_format: json_schema`. Defaults unchanged for sealed.ts and identify callers.
- `supabase/functions/price-check/rejection.ts` (+ `rejection.test.ts`): pure `classifyScan(reply)` → `{ rejected, reason, imageType, quality, readable, card }`, tolerant of shape drift; reason messages in one map, re-exported to the app through `src/lib/scanRejection.ts`.
- `price-check/index.ts`: new prompt and schema, single `Reading`, early return `{ rejected: true, reason, message, error: message }` with HTTP 200 (the `error` field is what keeps unedited callers working); `identification.alternates` saved as an empty list so stored rows keep their shape.
- `LiveScan.tsx` / `use-live-scanner.ts` / `liveDetect.ts`: new `rejected` phase that holds until "Try again" (no timed cooldown), checked before the generic error path; temp tile removed, preview URL revoked.
- Migration: `scan_events (id, user_id → auth.users, image_type text, blurry/glare_on_text/card_cut_off/too_dark boolean, readable boolean, reason text, created_at)`, index `(user_id, created_at desc)`, RLS `SELECT TO authenticated USING (user_id = (select auth.uid()))`, no insert/update/delete policies (service role writes).
- Not touched: candidate ranking (`ranking.ts`, `rank()`), ResultsStrip, ReviewSheet, Add to Collection flow, Scan.tsx, price-check-save.

## Optional ideas

- Delete the uploaded photo from storage when a scan is rejected.
- A small Admin count of rejections by reason, to see which problem is most common.
