# Camera-first Collection scan, Pack Rip camera fix, new How-to and automatic TCG blog

## 1. Pack Rip back-photo fix (phone)
- Test "Add back photo" on a phone-sized browser, then fix what breaks.
- Known risk on iPhones: the camera picker can fail to open if it isn't opened straight from the tap. Make the hidden photo picker a real element on the page, open it directly from the tap, and show a clear "Uploading…" state and an error with "Try again" if upload fails.
- Same fix applies everywhere the "add back photo" step is used (price result, card detail, collection).

## 2. Camera-first "Add to Collection"
When someone picks "Scan to Collection", the screen switches to a simple capture screen:
```text
[ Step 1 of 2: Front ]   big camera view, one shutter button
[ Step 2 of 2: Back  ]   "Flip the card over"
[ Review ] front + back thumbnails, Retake each, "Add to collection"
```
- Other options hide while capturing; a small "Upload photos instead" link remains.
- Upload option accepts several photos at once and pairs them in order (1st = front, 2nd = back, 3rd = next card's front…), with a review screen to swap or fix pairs before adding.
- Desktop keeps upload by default.
- Price Check stays front-only and unchanged.

## 3. Updated How-to section
- Rewrite the How it works page to cover: Price Check (front only), Scan to Collection (front + back), Live camera scanning, Pack Rip, Grading, Free webinar.
- Short steps with screenshots-style illustrations per feature.

## 4. "What's new in TCG" blog (fully automatic)
- Public pages: /blog (list) and /blog/:slug (post), linked in the header and footer, with search-friendly titles and descriptions.
- A weekly job (Mondays) builds one post per main game from our own price data only: biggest risers and fallers, most valuable chase cards, and new sets added.
- AI only writes the short intro and summaries from those numbers; it never picks cards or prices and never adds outside news. Every price shows the PriceCharting attribution.
- Posts publish automatically. If a week has too little data, no post is made.
- Admin can hide or delete any post from the admin area.
- "Big card sales" news is left out, because our data doesn't include individual record sales and automatic posts must not invent them.

## Technical details
- New table blog_posts (slug unique, game, week, title, summary, body sections as JSON, data snapshot, status published/hidden). Public read of published rows only; writes server-side only.
- Weekly backend function with a single-run lock, one post per game per week (unique slug), stops on AI billing errors and records why.
- Post rules (mover thresholds, minimum data) in a small helper with tests.
- Capture flow state in a small helper with tests (pairing uploaded photos, can-submit).
