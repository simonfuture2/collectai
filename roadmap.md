# Roadmap

## Graded slabs
- [x] Slab label read in Price Check and Add to Collection; label decides the card, finish and edition (Dragonite EX #90 shows Holo)
- [x] Unclear cert asked on a number pad, "Verify on {company}" links, "This slab is already in your collection"
- [x] Slab wording on Add to Collection, slab back accepted, no AI grade estimate for slabs
- [x] Tests, a real label read through Price Check, and screen checks
- [ ] PSA cert check is built but off until a PSA_API_TOKEN is added (Simon)
- [ ] Decide whether the full analysis should keep charging one credit for slabs (Simon)
- [ ] Try real PSA/BGS/CGC slabs on a phone (Simon); only a printed test label was read here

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

## Slab-only values (2026-12-22)
- [x] One graded value per slab (own company + grade), "No recent sales" + sold link, badge/cert header, tray/review/collection
- [x] cards.is_graded and related fields; GRADED badge only for real slabs (Corphish fixed)
- [x] Pokémon price list reloaded by hand; saved cards re-valued
- [x] Nightly price import rebuilt (database reads the file in slices, run log, 4:37 UTC + 6:37 retry); full run verified 2026-12-22
- [ ] Grades 1-6, CGC Pristine, BGS Black Label, TAG 10, ACE 10 prices — PriceCharting does not send them for this account; waits on Simon asking PriceCharting
- [ ] Delete the unused, empty pc_import_staging table — waits on Simon allowing table deletions in Settings → Agent permissions
