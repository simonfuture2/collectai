# Post Goldin's Instagram sales to the blog

## Goal
Goldin announces big sales (like the $2.4M 1999 Japanese Pokémon card) on Instagram. Those sales should become Sale news posts on the blog.

## Approach
1. Retry Goldin's Instagram automatically: each 6-hour check also tries to read the newest posts from Goldin's Instagram profile and from single post links. A post whose caption has a sale gets the same checks as today: a TCG card only, the card name and price written word for word in the caption, no duplicates, at most 3 a day.
2. Add a "Add sale from Instagram" box in the admin blog area as a backup. Simon pastes the post link, plus the caption if the link can't be read. The same fact checks run, and the post goes live with a link to the Instagram post as the source.
3. Run it on the $2.4M post Simon saw, to confirm the post appears.

## Technical details
- `blog-sales-watch`: add an Instagram step using Firecrawl scrape on post URLs (`instagram.com/p/...`), with the caption as the source text for `saleNewsRules` checks; `source_id` = post shortcode.
- New admin-only function `blog-sale-from-link` (is_admin check) taking `{url, caption?}`, reusing the extraction and verification code; when `caption` is pasted, the quote shown is from the pasted caption and the source link is the Instagram URL.
- Small form in the admin blog section.
- Tests: shortcode dedupe, and a pasted caption missing the price is refused.
