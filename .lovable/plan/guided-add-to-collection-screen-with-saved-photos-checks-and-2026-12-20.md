# Guided "Add to Collection" screen with saved photos, checks and full analysis

Prompts 5 and 6 are planned together, as agreed.

## What you get

A new screen at `/scan/collect` that walks the user through one card at a time: get ready, front photo, check, flip, back photo, check, photo checks, result. Each photo is saved the moment the user taps "Looks good", so a back photo can no longer go missing. After "Add to my collection" the card is studied for a grade estimate using both photos.

## Screen

Only a step indicator, the camera, one big shutter button, Back, Close and a flash toggle. No auto-capture, card detection, prices, tray, barcode, globe or sound.

```text
 Step 2 of 6                     [flash] [X]
 +--------------------------------------+
 |          camera + card outline       |
 +--------------------------------------+
     Take a photo of the FRONT.
 [Back]            ( shutter )
```

Steps, wording exactly as in your brief:

1. Get ready, "I'm ready"
2. Front photo
3. Check front: "Looks good" / "Retake", then green "Front saved"
4. Flip animation, "Now turn the card over.", "Done"
5. Back photo (never sent through the Price Check card gate)
6. Check back: "Looks good" / "Retake", then "Back saved"
7. Both photos side by side, "Checking your photos..."
8. Result: name, set, number/total, finish badge, "Add to my collection", then "Added! We're studying your card for a grade estimate. This takes about a minute." with "Add another card" and "See my collection"

Buttons are at least 56 px tall; layout covers phones and iPad portrait and landscape. If the camera is blocked, the shutter opens the phone's own camera instead (the method the current upload screen uses).

## Routing

- `/scan/live` mode menu keeps only "Price check" and "Insights". A device that remembered "Add to collection" falls back to Price check.
- An "Add to collection" entry in that menu opens `/scan/collect`.
- The review drawer's "Add N cards" button becomes active and opens `/scan/collect` with each selected card's PriceCharting id and finish. Cards are done one after another ("Card 1 of 3").
- The Price Check card sheet's disabled "Add to collection" button opens `/scan/collect` for that one card.
- The old back step is removed from the live scanner (flip banner, back capture, its state).
- Phones and tablets still land on `/scan/live`; desktop `/scan` is untouched.

## Saving photos

- Existing `card-images` storage, at `{user}/collect-{draft}/front.jpg` and `back.jpg`. No new bucket. Current access rule, confirmed today: a signed-in user can upload, view, change and delete only files in their own folder; photos of marketplace-listed cards are viewable by anyone. No change needed.
- Photos are shrunk to 2000 px on the long edge, JPEG quality 0.85, before upload.
- "Saved" appears only after the upload succeeded and the draft record was updated. Any failure shows "Couldn't save – tap to try again" and keeps the photo on screen. No silent failures.
- A new `collection_drafts` record per card remembers the photos and progress. Returning mid-flow shows "Finish adding your card?" with the saved photos, plus "Start over", which removes the draft and its photos.

## Photo checks

Run once both photos are saved:

- Front is one readable card (or slab) front with all four corners visible.
- Back is a card back with all four corners visible.
- The back belongs to the same game as the front.
- Neither photo is blurry, too dark or covered in glare.
- A sleeve passes with a gentle note. A toploader or slab covering the edges passes with "Take it out of the case for a better grade estimate."
- On a failure the user is told which photo in plain words ("The back photo is blurry. Let's take it again.") and sent to that step; the good photo is kept.
- The card is identified from the front with the same printed-text rules as Price Check (game, number first, exact / partial / none). A partial match shows the same-card finish picker before adding.
- When the card came from the review drawer, the front is checked against that card. If it is a different card, the user chooses: retake the front, or add the card that is in the photo.

## Adding and full analysis

- "Add to my collection" creates the card with both photo paths, PriceCharting id, finish and raw price, and marks the draft added.
- Full analysis then starts through the existing route (both-photo check, one credit, shared analysis engine). Both photos already reach the engine today; I will lock that in with a test.
- The collection shows "Studying your card..." on that card until the result arrives.
- Out of credits: the card is still added and shows "Run full analysis".
- Graded values for these cards come only from PriceCharting's graded prices. A grade with no price shows the condition estimate with no dollar value.

## Decisions I made (say if you want them different)

1. **Step counter:** steps 1–6 are numbered "Step N of 6"; the checking and result screens show no number, matching your "Step 2 of 6" example.
2. **Model:** the checks use the same Gemini Flash model Price Check uses today (3.5), not 2.5, so both read cards identically.
3. **Card not found:** if the front can't be matched to any priced card, the user sees "I couldn't find this card. Try again with better light." and retakes the front. Unmatched cards are not added.
4. **Case warning:** a toploader or slab warning does not block adding.
5. **No-price analysis rule:** the "no multipliers" rule is already enforced for cards with a PriceCharting match, which every card from this flow has. The older path for unmatched cards from the desktop upload screen is left as is.

## Technical details

Database (one migration):
- `collection_drafts`: id, user_id, front_path, back_path, status (`in_progress` | `verifying` | `failed` | `added`), extracted jsonb, pricecharting_id, finish, card_id, created_at, updated_at. Grants plus RLS by `user_id`.
- Guard trigger: signed-in users may only set `front_path`/`back_path` (must sit under `{uid}/collect-{id}/`) and the starting `pricecharting_id`/`finish`; changing a photo resets status to `in_progress`. Status, `extracted` and `card_id` are written by backend functions only.

Backend:
- `_shared/cardLookup.ts`: the catalog + live lookup and option selection moved out of `price-check/index.ts`, which then calls it; behaviour unchanged, existing tests must still pass.
- `_shared/collectVerify.ts`: prompts, schema and a pure `verifyPair()` rule (which photo fails, wording, warnings, expected-card check) with tests.
- `_shared/priceOnlyCard.ts`: `priceOnlyCardRow` moved from `price-check-save/rules.ts` and re-exported there.
- New `verify-collect-photos`: auth, owner + path check, two parallel Gemini reads at temperature 0 through `_shared/gemini.ts` (direct first, gateway fallback), lookup, writes `status`/`extracted`. Action `confirm` stores a finish pick, re-read from the price list so prices are never client-supplied.
- New `collect-add`: requires a verified draft with both paths, inserts the card (reusing the row builder), sets draft `added` + `card_id`, idempotent on repeat.
- `reanalyze-card` and `analysisEngine.ts` unchanged apart from a test that front and back are both passed.

Frontend:
- `src/pages/CollectScan.tsx`, route in `App.tsx`.
- `src/lib/collectFlow.ts` (step machine, step numbering, resume step from a draft, failure-to-step mapping) with tests; extends the ideas in `captureFlow.ts`.
- `src/lib/collectPhotos.ts` (resize maths, upload, draft update) with tests for the resize rule; `pickBackPhoto` reused as the camera fallback.
- `LiveScan.tsx`, `ReviewSheet.tsx`, `CardSheet.tsx`, `live/types.ts`: routing changes and back-step removal only.
- `Collection.tsx`: "Studying your card..." label for cards being analysed.

Checks: unit tests for the rules above, deploy the functions, a signed-in fake-camera browser run on phone, iPad portrait and landscape (happy path, failed upload retry, blurry-back retake, partial finish pick, resume after reload, review-drawer hand-off, out of credits), plus one live verification call on real photos.
