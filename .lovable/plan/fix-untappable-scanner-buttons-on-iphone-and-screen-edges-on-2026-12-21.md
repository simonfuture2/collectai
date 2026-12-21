# Fix untappable scanner buttons on iPhone and screen edges on all phones

## What I found (read-only check, nothing changed yet)

I opened /scan/live signed in, at iPhone sizes (390x664, 390x844, 375x553 and landscape), and asked the page which element is on top at the centre of each button.

**"Allow camera" - cause confirmed.**
The element on top is the bottom controls block (the hint row and the "0 of 5 saved" tray), not the button. That block is 362 px tall, is pinned to the bottom, and is drawn after the "Scan cards with your camera" panel, so it paints over the panel's lower half. On a 664 px tall screen it starts at 302 px while the button sits at 396-452 px. Its buttons work because they are on top; the Allow button underneath never receives the tap. In landscape the button is not covered, which matches iPad working.

**Top-right X - not reproduced here.**
In the sandbox browser the X itself is on top at every size. The sandbox runs Chrome's engine, not iPhone's, so I could not see the iPhone-only cause. The two likely ones, both removed by the steps below: the X shares an unlayered stack with the full-screen video and the permission panel (iPhone can route taps to a full-screen video), and the page behind the scanner can still scroll or bounce, which shifts where iPhone thinks fixed buttons are.

**Other findings**
- index.html already has viewport-fit=cover, so step 2 needs no change.
- The video already has autoPlay, playsInline and muted, but not pointer-events: none.
- "Allow camera" already asks for the camera before any wait, but through a shared function; it will be made explicit.
- Raw env(safe-area-...) is used in 8 places (LiveScan, CollectScan, ScanTutorial, BottomNav, Landing, PriceResult, AgentHQ).
- The Android app targets Android 16 (SDK 36) on Capacitor 8, so edge-to-edge is always on there.

## Steps

1. **Temporary tap check.** Add ?debug=taps to /scan/live: it records elementFromPoint at the X and at Allow camera and shows the result in a small on-screen box (and the console), so it can also be read on a real iPhone. Run it at iPhone and iPad sizes before and after the fix, report the result, then delete it in the same turn.

2. **Stacking on /scan/live.**
   - Camera layer (video, outline canvas, in-frame status pills, hint line): pointer-events: none, lowest layer.
   - Controls (top bar with mode menu and X, side icons, left/right columns in landscape, bottom tray and shutter row): one layer at z-30 with pointer-events: auto. Their wrappers stop catching taps in empty space.
   - Permission panel ("Allow camera", "Camera is blocked", "No camera found"): placed in the space between the top bar and the bottom block instead of the whole screen, at z-30, so nothing can cover it. Until the camera is on, the bottom block shows only the saved-cards tray and review arrow when cards exist; the shutter, hint, Card/Barcode and game picker are hidden because they do nothing without a camera.
   - "Try again" card after a rejected photo also sits at z-30.

3. **Edge variables.** In the global stylesheet:
   --sat, --sab, --sal, --sar, each var(--safe-area-inset-*, env(safe-area-inset-*, 0px)). Replace every raw env() in the 8 places above.

4. **/scan/live and /scan/collect containers.** h-[100dvh] overflow-hidden; top bar padding-top max(1rem, var(--sat)); shutter row and tray padding-bottom max(1rem, var(--sab)); left/right padding max(0.75rem, var(--sal)/var(--sar)) for landscape. touch-action: none only on the camera layer; sheets and the tray keep normal scrolling. Lock page scrolling behind both screens while they are open.

5. **Video.** autoPlay playsInline muted plus pointer-events-none on both screens.

6. **Allow camera.** The click handler calls navigator.mediaDevices.getUserMedia as its first statement. Blocked shows exactly: "Camera is blocked. Open Settings > Safari (or Chrome) > Camera and choose Allow, then come back." Not found shows: "No camera found." "Choose a photo instead" and "Try again" stay. /scan/collect shows the same two sentences in its camera area.

7. **Rest of the app.** Top padding on the public header and the signed-in header; bottom navigation; full-screen sheets, drawers, dialogs and the tutorial get top/bottom/side padding from the variables; Landing's sticky bar, PriceResult's bottom bar and the admin phone bar switch to the variables.

8. **Android 15+.** Confirm in the Capacitor version installed how it supplies --safe-area-inset-* to the page and set that option if it is not the default; no other native change planned.

9. **Checks.** Browser run at iPhone portrait (three heights), iPhone landscape, iPad portrait and landscape with simulated edge insets: every control is the top element at its own centre, Allow camera and X respond to taps, blocked and no-camera messages appear, nothing overlaps, tray still scrolls. Existing scanner tests rerun.

## Decisions to flag
- Bottom controls are hidden until the camera is on (tray and review arrow stay if you have saved scans).
- The old two-column "iPhone and iPad / Android" help under "Camera access is off" is replaced by your one sentence.
- Step 8 only reaches Android users after a new Play upload (version code +1).
- I cannot run a real iPhone. After the build, please tap the X and Allow camera on your iPhone in Safari and Chrome; if the X still fails, the on-screen ?debug=taps readout from your phone is the next step, so I can keep it in until you confirm if you prefer.

## Technical details
- Files: src/index.css, src/pages/LiveScan.tsx, src/pages/CollectScan.tsx, src/components/live/ScanTutorial.tsx, src/components/BottomNav.tsx, src/components/PublicHeader.tsx, signed-in header component, src/components/ui/{sheet,drawer,dialog,alert-dialog}.tsx, src/pages/{Landing,PriceResult}.tsx, src/pages/admin/AgentHQ.tsx, capacitor.config.ts (only if step 8 needs it).
- Not touched: use-live-scanner.ts, liveDetect.ts, cameraStill.ts capture path, price-check, Scan.tsx, any backend function or table.
- guideBox already measures the bottom block, so the frame position follows the new padding without a logic change.
