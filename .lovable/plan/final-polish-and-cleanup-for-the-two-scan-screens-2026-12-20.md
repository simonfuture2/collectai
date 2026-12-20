# Final polish and cleanup for the two scan screens

## What I checked first

- Camera today: both screens already ask for the rear camera. Price Check asks for 1920x1080; Add to Collection asks for up to 4K. Neither asks for continuous focus.
- Shutter today: both screens already take the photo from the full camera picture, not from the small 10-per-second frame. But Price Check then shrinks the cropped card to 630x880 before sending it, and crops exactly on the card edge with no padding.
- Layout today (measured in a test browser): on iPad landscape the frame's bottom edge sits 29 px under the hint line and tray. On a phone held sideways the frame runs under the top bar and most of the tray. iPad and phone portrait are clear.
- Small buttons on Price Check today: mode menu (34 px tall), close (38), help/language/flash/sound (44), gallery (42), game picker (34), Card/Barcode (28), review arrow (40), tray remove (44), and the sheet buttons (40). Add to Collection is already 56 px throughout.
- Corner pop-ups today: seven on Price Check (saved to Insights, couldn't save, couldn't save your choice, no credits x2, analysis started, analysis couldn't start). Add to Collection has none.
- Matching: `price-check` and `verify-collect-photos` both import the same shared matching files (`_shared/cardLookup.ts` and `_shared/cardMatching.ts`). Nothing calls the old name-word ranking any more; its code is still sitting unused in two files.

## What will change

### 1. Camera (both screens)
- Rear camera, asking for the highest picture the device offers (4K where available, never below 1920x1080 when the device can do it).
- Ask for continuous focus where the device supports the setting; iPad and iPhone focus continuously on their own.
- Shutter tap takes one still at the camera's full size. On Android Chrome it uses the camera's real photo mode; on iPad/iPhone Safari, which doesn't offer that, it grabs the full-size camera picture.
- Price Check keeps the cropped card at its real size (up to 2000 px on the long edge) instead of shrinking it to 630x880.

### 2. Price Check crop
- The detected card outline is widened by 5% on every side (kept inside the picture) before it is flattened and sent. The fixed guide box gets the same 5% when detection is off.

### 3. Layout
- Portrait (iPad and phone): unchanged positions, bigger buttons.
- Landscape (iPad and phone): the frame stays centred at 70% of screen height. The tray moves to a column on the left, the icons, shutter and review arrow sit in a column on the right, and the hint line sits right under the frame. Nothing overlaps the frame.
- A test measures every control against the frame on iPad portrait, iPad landscape, phone portrait and phone landscape.

### 4. Button sizes
- Every tappable control at least 48 px; primary buttons 56 px (shutter, "Try again", "Add N cards", "Save to Insights", "Add to collection", "Allow camera").
- Applies to the Price Check screen, tray, review drawer, card sheet, tips sheet and the game/mode menus. Add to Collection is checked and only touched if something is under size.

### 5. Messages
- All seven corner pop-ups on Price Check are removed. Scanner messages show in the frame or on the hint line under it. Messages about a card you have open ("Saved to Insights", "Couldn't save Pikachu: reason", "No credits left") show inside that card's sheet, since the sheet covers the frame while it is open.
- "Starting camera…" moves from the top of the screen into the frame.

### 6. Dead code to remove
Already gone from earlier prompts (confirmed by search): AUTO state and toggle, `SHARP_GRACE_MS`, auto-scan toasts, the `awaitingBack` back step and banner, `saveAll()`.

Still present and to be removed now:
- The after-scan "cooldown" that only existed to stop auto-scan re-shooting the same card: `cooldown` phase, `cooldownDone`, `LEAVE_MS`, `DUP_HAMMING_MAX`, the duplicate-photo hash refs, `skipDup`, and the debug readouts for them.
- Unused `scanState()` and the always-0-or-1 `progress` value on the hint line.
- `"collection"` as a live-scanner mode and the `backPath` field on tray cards and the saved session (the live scanner no longer takes backs).
- Full-analysis code in the live scanner that no button reaches (`sheetFull`, `fullOne`, `onFull`), if the card sheet confirms no caller during the edit.
- Old ranking helpers used only by their own test: `groupParallels`, `languageBoost`, `parallelLabel`, `baseKey`, `isJapaneseProduct`, `accuracy` in `price-check/ranking.ts`, and the unreachable name-word branch of `searchCatalogCandidates` in `_shared/pricecharting.ts`. Prices and their sources are not touched.
- `liveDetect.test.mts` and the other affected tests are updated and must pass.

The final message lists every item actually removed.

### 7. Matching check
- Add a small test that fails if either function stops importing the shared matching files or if the old ranking names reappear.

### 8. Change list
- The final message lists every file and table changed across Prompts 1-8, taken from the project history (69 files so far, plus this one), grouped by screens, shared rules, backend functions and database (`scan_events`, `collection_drafts`, two new `profiles` settings).

## Decisions I'm making, say if you want otherwise
- Landscape uses side columns so the frame can stay at 70%. The alternative is shrinking the frame to fit above the tray.
- The game picker's label "Auto" (meaning any game) becomes "Any game", so it can't be mistaken for auto-scan.
- The "found" beep stays; it plays after every tap scan and was never auto-only.

## Left alone
`Scan.tsx` (desktop), where prices come from, the marketplace, all other pages, and the tutorial added last time.

## Technical details
- `src/lib/liveDetect.ts`: add `padQuad(quad, 0.05, w, h)` and `cardOutputSize(quad, maxLongEdge)` (pure, tested); `warpCard`/`cropCard` use them; drop cooldown constants and helpers.
- `src/lib/cameraStill.ts` (new, shared): `CAMERA_CONSTRAINTS`, `enableContinuousFocus(track)` (capability-checked `applyConstraints`), `takeStill(track, video)` using `ImageCapture.takePhoto()` when present, with a full-size video-frame fallback and orientation handled via `createImageBitmap`.
- `src/pages/LiveScan.tsx`: shared camera helpers; quad scaled from analysis frame to still size; landscape rails via a `landscape:` layout and a `guideQuad()` that reads the measured free area; inline `notice` state replaces `useToast`; removals above.
- `src/pages/CollectScan.tsx`: shared camera helpers only.
- `src/components/live/ResultsStrip.tsx` (vertical variant in landscape), `ReviewSheet.tsx`, `CardSheet.tsx`, `HelpSheet.tsx`: sizes and inline messages.
- `src/components/live/types.ts`, `src/lib/priceSession.ts`: drop `collection` mode and `backPath`; old saved sessions with the extra field still load.
- `supabase/functions/price-check/ranking.ts` + test, `_shared/pricecharting.ts`: remove unused ranking; redeploy `price-check` and `verify-collect-photos`; run their tests.
- Checks: unit tests; signed-in fake-camera browser run on 1180x820, 820x1180, 844x390 and 390x844 measuring overlap and tap sizes, confirming no toast appears and messages render in the frame or sheet; one live lab scan to confirm the larger padded crop still matches.
- Not possible from here: a real iPad Safari camera. I'll say so in the final message.
