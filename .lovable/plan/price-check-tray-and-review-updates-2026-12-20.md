# Price Check tray and review updates

## Tray behavior
- Add a card only after an EXACT match or after the user confirms an option from a PARTIAL match. Remove the temporary card tile and its skeleton; the existing camera-frame spinner remains the only reading indicator.
- Limit the tray to five retained scans. Show `N of 5 saved`; at five, disable the shutter and show `Tray full – remove a card or tap the arrow to review.` Never evict an older scan to make room.
- Deduplicate cards by PriceCharting product ID plus finish. A duplicate is not added or substituted; flash `Already saved` in the camera frame.
- Each confirmed tile shows the user's scan thumbnail, card name, collector number, finish badge and ungraded price with two decimals. Give every remove button an accessible name and a minimum 44 × 44 px target.
- Keep the total as the sum of retained ungraded prices, formatted to two decimals.
- Leave identification, matching, price selection, camera capture and barcode lookup rules unchanged.

## Session restoration
- Replace the reduced session record with a serializable snapshot of the complete confirmed tile: ordered candidates, chosen product and finish, price ladder, match/confirmation state, printed details, language, image/back paths, saved card ID and timestamp.
- Do not persist object URLs. Restore image paths and resolve fresh signed thumbnails after reload.
- Preserve tray order and all five entries instead of storing a value-sorted, truncated projection. Removing one scan, changing the selected finish and clearing the tray update the same stored snapshot.
- Keep restored PARTIAL scans out of the confirmed tray until the user has chosen an option.

## Review drawer
- Start with every checkbox empty each time the drawer opens.
- Make the whole eligible row toggle its checkbox, and add a `Select all` text button for eligible cards.
- Use `Pick the cards to add` while nothing is selected, then `Add 1 card` / `Add N cards` as selections change.
- Per Simon's choice, implement the labels and selection state now but keep this action disabled until Prompt 5 supplies the separate Add to Collection screen. It must not call the old save loop or `price-check-save`.
- Remove `Full analysis on selected` from this drawer. Full analysis remains a collection action after front and back photos exist.
- Keep `Keep scanning`. Make `Clear` ask `Remove all your scans?` before deleting the tray and its stored session.
- Remove the old `saveAll()` loop and its swallowed errors. Remaining individual save failures name the affected card and show the actual reason.

## Saving rules
- Price Check results remain stored in `price_checks` with a front photo only; no back photo is required for the price check itself.
- Creating a `public.cards` row for a collection requires both front and back photos. Until Prompt 5, disable Price Check's detail-sheet Add to Collection and Full Analysis actions rather than leaving another front-only save path.
- Insights keeps its current front-only card save behavior, as Simon chose. Its remaining save action continues to show specific errors.
- Existing Add to Collection mode keeps its current back-photo step until Prompt 5 replaces it.
- Change `price-check-save` so `frontOnly` is honored only for an explicit Insights save; a missing back still rejects collection/default saves, and back-photo ownership validation remains enforced.
- Do not change `reanalyze-card`, `analysisEngine.ts`, `Scan.tsx`, identification or camera code.

## Technical changes
- Update `src/components/live/ResultsStrip.tsx`, `ReviewSheet.tsx` and the directly related save-action rendering in `CardSheet.tsx`.
- Update `src/pages/LiveScan.tsx` to add only confirmed tiles, enforce the five-item limit and duplicate rule, remove `saveAll()`/`fullAll()`, wire confirmation for Clear, and disable actions waiting for Prompt 5.
- Rework `src/lib/priceSession.ts` and its adjacent tests for complete ordered snapshots and the five-entry limit.
- Update `supabase/functions/price-check-save/rules.ts` and its adjacent tests, with the minimal request-handler change in `index.ts`; deploy that function after tests pass.
- No database migration is needed.

## Verification
- Add focused tests for the five-entry retention rule, full selected-option/finish restoration, duplicate identity, front-only Insights permission and collection back-photo rejection.
- Run the related frontend and edge-function tests and check the platform build result.
- In the signed-in scanner with a fake camera and controlled responses, verify EXACT, confirmed PARTIAL, NONE, duplicate, five-card, removal, reload restoration, empty review selection, Select all, clear confirmation, Insights saving and the disabled Prompt 5 actions.
- Confirm no reading skeleton appears, the tray total stays at two decimals, remove targets are at least 44 px, and no save failure is silently swallowed.
