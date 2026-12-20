# Scan tutorials for Price Check and Add to Collection

## What you get

A short picture tutorial that pops up over the camera the first time someone opens each scan screen. One idea per card, big text, a simple picture on each.

Price Check (`/scan/live`), 4 cards:
1. "Put one card inside the box. Front side up."
2. "Tap the big round button."
3. "We'll tell you the card and its price. If it's not right, tap the right one below."
4. "You can save up to 5 cards here. Tap the arrow to add them to your collection."

Add to Collection (`/scan/collect`), 4 cards:
1. "Put your card on a flat table in a bright room."
2. "Take a photo of the front."
3. "Flip it over and take a photo of the back."
4. "We check both photos, add your card, then study it for a grade."

## How it behaves

- Opens by itself the first time a person opens each screen. Each screen is remembered separately.
- Buttons: "Back", "Next" and "Skip". The last card shows "Let's go!" instead of "Next". No "Back" on the first card.
- Swipe left or right to move between cards. Dots show which card you are on.
- Every card has a "Don't show this again" switch. It is saved to the person's account, so it follows them to another phone or tablet. If the account can't be reached, it is remembered on that device instead.
- Skipping or finishing without the switch on means the tutorial shows again next time.
- The ? button always replays that screen's tutorial, even when it is switched off.
- The tutorial has a "More tips" link that opens the existing tips sheet (the four tips and the scan effects switch stay as they are).
- Covers the screen with a dark overlay; the shutter can't be tapped while it is open.
- Sized for phone, iPad portrait and iPad landscape (picture beside the text in landscape, above it in portrait).

## Three things I found that shape the plan

1. Add to Collection has no ? button today. I will add one at the top next to the flash button. Its "More tips" link opens the same tips sheet without the scan effects switch, since that screen has no effects.
2. There is no Settings page in the app. Account switches ("Public collection", "Email updates") sit in a card on the Dashboard, so "Show scan tips" goes there, in the same style. Turning it on shows both tutorials again; turning it off hides both.
3. Both scan screens already send signed-out visitors to sign up, so the on-device memory is a safety net rather than a path anyone normally reaches.

Insights mode on the live scanner shares the Price Check tutorial and its setting.

## Left alone

Capture, detection, matching, the tray, review drawer, saving, photo checks and full analysis. The tips sheet content is unchanged apart from being opened from the tutorial.

## Technical details

Database (one migration, additive):
- `profiles.tutorial_price_check_hidden boolean not null default false`
- `profiles.tutorial_collect_hidden boolean not null default false`
- Existing own-row SELECT/UPDATE policies on `profiles` already cover reads and writes; no policy change.

New files:
- `src/lib/scanTutorial.ts` — card text, picture keys and column/localStorage key per mode (`price`, `collect`); pure helpers `shouldAutoShow(hidden)`, `nextIndex`/`prevIndex`, `isLast`; `readHidden(userId, mode)` and `writeHidden(userId, mode, hidden)` that use `profiles` when signed in and fall back to try/catch-wrapped localStorage on no user or a failed request; `resetScanTips(userId, show)`.
- `src/lib/scanTutorial.test.mts` — exact card wording and count per mode, button labels (first/middle/last), auto-show rule, localStorage fallback when storage throws.
- `src/components/live/ScanTutorial.tsx` — full-screen overlay dialog (focus trap, Escape = Skip), embla carousel (already installed) for swipe, lucide-based illustrations (card in a frame, round shutter, price tag with options, tray with arrow; table and lamp, front photo, flip, sparkle check), dots, switch, "More tips" link, buttons at least 56 px.
- `src/components/ScanTipsToggle.tsx` — "Show scan tips" switch for the Dashboard card.

Edited files:
- `src/pages/LiveScan.tsx` — ? opens the tutorial; auto-open once after the user id loads and the setting is read; tutorial open state added to `blockedRef`; "More tips" opens `HelpSheet`.
- `src/pages/CollectScan.tsx` — add ? button, same auto-open and replay; overlay sits above the camera and does not change the step.
- `src/components/live/HelpSheet.tsx` — effects switch becomes optional so the collect screen can reuse the sheet.
- `src/pages/Dashboard.tsx` — render `ScanTipsToggle` beside the existing switches.

Checks:
- Run the new tests and the existing scanner tests.
- Signed-in browser run with a fake camera on phone, iPad portrait and iPad landscape: first-open auto-show on both screens, Next/Back/Skip/"Let's go!", swipe, switch persists after reload, ? replays when hidden, "More tips" opens the sheet, Dashboard switch brings both back, shutter blocked while open.
