# Save every scan photo as just the card, upright

## What I found

- Price Check (/scan/live) crops with the outline found on the small live picture, or the on-screen box when nothing was found, with 5% padding. It never asks which way up the card is.
- Library photos on /scan/live are searched for a card; when none is found the whole photo is sent.
- Add to Collection (/scan/collect) saves the whole photo, uncropped. That is why Corphish looks the way it does.
- No untouched copy is kept anywhere today.
- The tray, collection page, card page, share page and analysis all read the one saved front photo. Replacing that file in place updates all of them, so those screens need no changes.
- Corphish today: one collection card (front and back), one Insights card and two price checks, all on the same account.

## What changes for the user

Price Check (/scan/live)
1. Tap the shutter. The full-size photo is searched for the card's four corners and flattened to a card shape (63:88) or slab shape, with 3% margin.
2. If the corners can't be found, the photo check that already runs returns where the card is, and the photo is cropped to that with 3% margin.
3. If that fails too: "I couldn't find the card's edges. Try a plain, darker background." with a Retake button. Nothing is added to the tray and nothing is looked up.
4. The photo check also says which way up the card is; the saved photo is turned to match. Slab label goes at the top.
5. The tray picture switches to the final cropped, upright photo.

Add to Collection (/scan/collect)
1. Tap the shutter. A short "Getting your photo ready..." appears (about 1-2 seconds) while the photo is cropped and turned upright.
2. The "Looks good / Retake" screen shows that cropped, upright photo. What is approved is exactly what is saved.
3. Same edges message and Retake when the card can't be found.
4. The photo check after both sides ("Checking your photos...") stays as it is and runs on the cropped photos.

Library photos on both screens are loaded with the phone's own rotation applied first, then go through the same steps.

Two files per side: the cropped upright one (used everywhere) and an untouched copy next to it with "_original" in its name (front.jpg + front_original.jpg, back.jpg + back_original.jpg; Price Check photos get the same pairing).

## Things that behave differently from today

- Price Check no longer falls back to the on-screen box when the card isn't found. It tries the photo check's box, then asks for a retake. Expect a few more retakes on light or busy backgrounds.
- Add to Collection gains one quick photo read per side before the approval screen, because the upright direction has to be known before the user approves. This is a small extra cost per card.
- Long side is always vertical. A card printed sideways (some sports and special cards) is saved long-side-up, with its text sideways.
- Margin goes from 5% to 3%, as requested.
- Matching and pricing are not touched.

## Existing photos (Corphish and the rest)

- A new admin-only tool, "Re-crop saved photos", under /admin. It runs the same crop and upright steps on photos already saved, keeps the current file as the "_original" copy first, then replaces the main photo.
- It runs one card at a time (Corphish first, as the test), then in batches for the rest: 32 scanner-made cards and 100 Price Check photos. Photos whose edges can't be found are left as they are and listed.
- Older Price Check photos were already cropped when saved, so their "_original" will be that earlier crop; the true full photo no longer exists. Corphish's collection photos are still the full photos.
- Cards added through the older upload screens (about 140) are not included unless you want them.

## Checks before I call it done

- Automatic tests for: 3% margin, card and slab output shape, turning the photo check's box into a crop, the upright turn, file naming, and the new retake reason.
- A run in the browser on both screens with test photos: tilted card on a dark table, card on a white table (forces the fallback), a slab, a sideways phone library photo, and a photo with no card.
- Corphish re-cropped and checked on the collection page and share page.
- I can't hold a real phone, so a real iPhone and Android test is still needed from you.

## Technical details

- `src/lib/liveDetect.ts`: `CROP_PAD` 0.03; `cardOutputSize` forces 63:88 or `SLAB_ASPECT` by detection kind; new pure helpers `boxToQuad(box_2d, w, h)` (validates [ymin, xmin, ymax, xmax] 0-1000), `uprightTurn(w, h, rotation_needed)` and `rotateCanvas`. Detection runs on a downscaled copy of the full-size still (the detector's thresholds are tuned for 360 px wide); the warp uses the full-size pixels. One detect + warp per tap runs even on devices marked slow.
- New `src/lib/cardCrop.ts`: one `prepareCard(still, read?)` used by LiveScan (camera + library) and CollectScan, returning `{ card, original, source: "corners" | "box" | null }`; library loads via `createImageBitmap(file, { imageOrientation: "from-image" })`.
- `_shared/scanRejection.ts` and `_shared/collectVerify.ts`: prompts and both schema dialects gain `box_2d` and `rotation_needed` (enum 0/90/180/270; slab: label at top); `classifyScan` gains reason `no_edges` when the client reports no corners and the box is missing or invalid; tests alongside.
- `price-check`: accepts `cropped: boolean` and `originalPath`; returns `box_2d` / `rotation_needed`; `no_edges` rejects before any lookup or `price_checks` write and logs to `scan_events`, like other rejections. The browser then overwrites the same `image_path` with the final photo when a box crop or a turn was needed.
- `verify-collect-photos`: new `action: "prepare"` (side) reads `{side}_original.jpg` with the existing front/back prompt and returns box, turn and slab flag only; it writes nothing to the draft, so the `collection_drafts_guard` rule is unchanged. `front_path` / `back_path` keep their exact current values; originals are found by name, so no table changes.
- `src/lib/collectPhotos.ts`: `saveDraftPhoto` uploads the approved crop to `{side}.jpg`; the original is uploaded untouched at shutter time. `collectFlow.ts` gains `originalPhotoPath` with tests.
- Backfill: admin-checked function `recrop-photo` (lists targets, signs downloads, accepts the re-cropped upload and writes with the service role after an `is_admin` check); a small section in the admin shell registered in `src/lib/adminSections.ts`. Cropping itself runs in the admin's browser with the same `prepareCard`.
- Memory and AGENTS notes updated: 3% margin, two files per side, one crop helper shared by both screens.
