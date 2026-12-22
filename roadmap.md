# Roadmap

## Graded slabs (brief of 2026-12-22) — not started, paused to save credits
- [ ] Read the full slab label (company, grade, words, special, cert, label lines/year/set/name/number/variant) in price-check and verify-collect-photos
- [ ] Label decides the card for slabs; label HOLO / EX-HOLO / REV.HOLO / 1ST EDITION set finish and edition (Dragonite EX #90 "EX-HOLO" must not show "Normal": the stored list has it unmarked as "Dragonite EX #90", Pokemon Dragon)
- [ ] Unclear cert digit: leave blank, ask on a number pad pre-filled with the digits read
- [ ] PSA cert check from the backend only when PSA_API_TOKEN is set (not set yet); PSA record wins, mismatch logged; other companies get a "Verify on {company}" link
- [ ] Same company + cert already owned: "This slab is already in your collection"
- [ ] Add to Collection slab wording, slab back accepted, no "take it out of the case" warning, no AI grade estimate (reanalyze-card does not pass the known grade to enrich-card yet)
- Raw-card matching must stay unchanged

## Scan screens final polish
- [x] Full-size still, 5% padded crop, continuous focus where offered
- [x] Landscape layout without overlap, 48/56 px buttons, messages in the frame or card sheet
- [x] Leftover auto-scan and old ranking code removed; tests and six-size browser check

## Scan tutorials
- [x] Price Check and Add to Collection tutorials, saved per account, Dashboard "Show scan tips" switch
- [x] Tests and signed-in browser checks (iPad portrait/landscape, phone)

## Guided Add to Collection (/scan/collect)
- [x] Draft record, photo saving, photo checks and add-card services
- [x] Guided screen, live-scanner hand-over, old back step removed
- [x] Tests, browser checks (phone, iPad portrait/landscape) and a live real-photo check

## Price Check tray and review
- [x] Confirmed-only five-card tray, dedupe, complete session restore
- [x] Empty-selection review, clear confirmation and Prompt 5 placeholders
- [x] Insights-only front-only card saves, focused tests, browser checks and deployment

## Printed-text Price Check matching
- [x] Strict game/name/number matching, extraction and audit persistence
- [x] Finish options, pending confirmation and price display
- [x] Focused tests, browser verification and function deployment (42 tests; mocked scanner flows; live Minun lab and mismatched selection checks)

## Manual live scanner
- [x] Shutter-only capture, hint-only detection and manual scan effects
- [x] Front-only saves for Insights; collection cards require front and back photos
- [x] Scanner tests and iPad portrait/landscape browser checks

## Outreach
- [x] Sending lanes, broadcasts, cold inboxes, Instantly adapter
- [x] Sequences & drips engine (sequences, rules + tests, sequence-tick, n8n actions, admin screen, bulk enroll, person view, booking replies)
- [ ] SendGrid credits + SENDGRID_UNSUB_GROUP_ID (Simon) — needed for opted-in sends (Lead magnet welcome, New users)
- [ ] Add Gmail cold inboxes in Channels + n8n send step uses each email's from address (Simon) — cold steps wait until then
- [ ] n8n: workflow calling agent_next_steps_to_draft → agent_attach_draft for AI-written steps (n8n not connected here)
- [ ] Instantly API key + campaign id (Simon, later)
- [ ] Schedule the story broadcasts after tests arrive

## Lead generation for volume (2026-11-11)
- [x] Places shop search + import, live Google details, cost estimate, daily cap
- [x] Seller/creator CSV import, YouTube channel import
- [x] Website enrichment with sourced facts + fit score
- [x] Referral friend reward after 5 price checks, 30/month cap, Share this find, attribution
- [x] Two new guides with consent; QR show flyers; events; community keywords
- [x] Daily lead run 7:00 ET with Overview summary
- [ ] Bel Air Places search + 10-shop import — blocked: Google key needs Places API (New) enabled

## Sales rep workspace (2026-11-11)
- [x] sales_reps table + rep RLS on leads/activities/enrollments/outreach
- [x] /reps workspace: Today, call outcomes, book meeting, pipeline board, my results
- [x] Admin Reps section (invite, territories, goals, deactivate), assignment round-robin, unassigned queue, leaderboard, commission report
- [x] Rep name/signature/booking link + reply-to in sequence emails
- [x] Test with a second rep account
- [ ] AI-written (n8n) sequence steps don't carry the rep's name/reply-to yet — waits on n8n

## Shop Partner Program
- [x] Shops, /s/:slug, counter kit, /partner dashboard, staff Pro, shop mode, revenue report, rep onboarding, /partners form, sample test

## Deliverability and reporting (2026-11-11)
- [x] Email health card: SPF/DKIM/DMARC/MX per domain, cold-domain check, per-inbox 7-day health
- [x] Auto-pause inbox (>3% bounces or any complaint); Gmail bounces via n8n agent_record_bounce → suppressions
- [x] SendGrid Event Webhook → suppressions; broadcasts pause above 0.1% spam; Overview banner
- [x] Results: sequence/step funnel, lead type, source, shops, reps, week-over-week arrows, CSV
- [x] Weekly summary Mondays 8:00 ET (schedule id 44), test copy sent
- [ ] SendGrid webhook live — waits on Simon adding the webhook + SENDGRID_WEBHOOK_PUBLIC_KEY
- [ ] Gmail bounce matching — waits on n8n workflow calling agent_record_bounce

## Upright scanner photos (2026-12-22)
- [x] Shared crop/orientation, 3% margin, original copies, both scan screens
- [x] Admin re-crop tool; Corphish four photos re-cropped
- [x] Scanner browser checks (card, slab, fallback, Retake, approval save); Corphish card/collection verified
- [ ] Real iPhone/Android camera check — waits on Simon
