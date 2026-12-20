# Manual-only live scanner

## Capture and detection
- In `src/hooks/use-live-scanner.ts` and `src/pages/LiveScan.tsx`, remove the AUTO state, persisted preference, play/pause toggle, toggle messages, and every automatic transition into capture. A capture can start only from the shutter button.
- In `src/lib/liveDetect.ts`, keep OpenCV detection for the card outline and live guidance only: “Move closer”, “Hold still”, and “Put the card inside the box”. Detection results must never invoke `captureNow`.
- Delete `SHARP_GRACE_MS`, its 1,800 ms blurry-capture path, and its test. Remove the now-unused automatic-capture timing logic where it has no remaining hint purpose.
- Keep the fixed guide box when OpenCV is loading, slow, or unavailable, but never capture from that loop. Show “Line the card up in the box, then tap the button.”
- On a shutter tap, take one full-resolution still, crop to the detected card quadrilateral or the fallback guide box, and make one `price-check` request. Disable the shutter while `busyRef` is true and show “Reading your card...” in the camera frame.

## Camera-screen presentation
- Show the yellow locked frame, laser effect, and “Checking price...” only after a shutter-initiated capture.
- Remove the AUTO button and label from the right-side controls. Keep help, flash, language/game, and sound; sound also plays the found confirmation after manual scans.
- Center a 63:88 portrait guide, approximately 60% of screen height on iPad portrait and 70% in landscape, with spacing that keeps the right-side controls from overlapping it.

## Back photos and saving
- In Price Check and Insights, remove the `awaitingBackRef` flow, the flip-the-card banner, and the back-required save failure. Add to Collection keeps its existing back-photo step.
- Allow Price Check and Insights to save price-only cards with the front image alone. Make the corresponding small `price-check-save` change so these saves accept a missing back path while preserving validation and storage of any supplied path; Add to Collection continues to require a back.
- Leave full-analysis, candidate selection, pricing, and identification behavior unchanged.

## Verification
- Update `src/lib/liveDetect.test.mts`: remove the sharp-grace test and cover hint-only detection and the non-capturing fallback.
- Run the relevant tests and check the running scanner: a steady card never captures by itself, each shutter tap causes one request, the shutter stays disabled while busy, and the manual-only effects and messages appear at the right time.
- Check iPad portrait and landscape guide sizing and control clearance. Verify front-only saves in Price Check and Insights and the unchanged back requirement in Add to Collection.

## Out of scope
- No changes to `price-check`, the bottom tray, the review sheet, `Scan.tsx`, unrelated pages, or the database schema.
