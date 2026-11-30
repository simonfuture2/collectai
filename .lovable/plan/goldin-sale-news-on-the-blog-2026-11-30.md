# Goldin sale news on the blog

## What you get
- A new kind of blog post: "Sale news", e.g. "Goldin just sold a 1999 Japanese Pokémon card for $2.4 million".
- Checked every 6 hours. When Goldin announces a new TCG sale (Pokémon, One Piece, Magic, Yu-Gi-Oh!, Lorcana), a short post goes up on /blog automatically, matching your "fully automatic" choice.
- Each post shows the card, sale price, sale date, a link to Goldin's original post or lot page ("Source: Goldin"), and, when we have it, today's raw/graded value of the same card from our price data, plus a "Check your card's value" button.
- Sports, comics and non-sale posts (giveaways, promos) are skipped.
- Admin Hide / Delete buttons work on these posts like the weekly ones.

## Where the news comes from
- Goldin's public accounts on X and Instagram, plus Goldin's own results/news pages on goldin.co as a backup, since social sites often block automated reading.
- Read with Firecrawl (already connected for eBay prices). If a source can't be read, it's skipped and logged; nothing is guessed.

## Accuracy rules
- The price, card name, year and grade must appear word for word in Goldin's post. If any is missing or unclear, no post is published.
- AI may only pull those facts out and write a 1–2 sentence intro around them; it can't add numbers, records or claims.
- Each Goldin post is used once (no duplicates). At most 3 sale posts a day.
- Goldin images aren't copied; posts link to the source instead.

## Limits
- Instagram and X may block reading at times; then posts will come only from goldin.co, and may lag a day.
- Only Goldin for now; other auction houses (PWCC/Fanatics, Heritage) could be added the same way later.

## Technical details
- blog_posts: add `kind` ('weekly' | 'sale', default 'weekly'), `source_url`, `source_id` (unique); relax UNIQUE(game, week_start) to apply to weekly only.
- New table blog_sources (name, url, enabled) seeded with Goldin X, Instagram, goldin.co results; admin-only.
- New edge function blog-sales-watch (cron every 6 h, lock like blog_job_acquire): Firecrawl scrape → candidate posts → AI extraction to strict JSON via callClaude → _shared/saleNewsRules.ts verifies each field appears in the source text, TCG-only, dedupe, daily cap → insert.
- Optional price match via pricecharting_catalog (never AI-chosen).
- Tests in _shared/saleNewsRules.test.ts for verification, TCG filter, dedupe and cap.
- /blog shows a "Sale news" label and source link; AGENTS.md rule updated (sale posts are the only non-PriceCharting posts, facts only from the cited source).
