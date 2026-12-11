# Card scanner search pages

## Goal
Add pages that match what collectors search for on Google. Each page sends visitors straight to a free sign-up and their first price scan.

## New pages (one shared layout, different text for each)
| Address | Main heading (matches the search) |
|---|---|
| /pokemon-card-scanner | Pokémon Card Scanner |
| /pokemon-card-value | Pokémon Card Value Checker (also answers "How much is my Pokémon card worth?") |
| /sports-card-scanner | Sports Card Scanner |
| /one-piece-card-scanner | One Piece Card Scanner |
| /card-scanner-app | Card Scanner App (Android + web) |

Each page includes:
- A heading and short intro written for that card type.
- The 4-step "how a scan works" section, using the real live-scanning screenshots and the promo video that's already on the homepage.
- A "Scan a card free" button that opens sign-up and, once the account is made, drops the person on the price scan. An "Already have an account? Sign in" link goes to the same place.
- A "Get it on Google Play" link.
- 4–5 common questions answered only with true facts: prices come from PriceCharting, the price check is free, which card types are supported, and how matching works. No made-up accuracy numbers, reviews or user counts.
- Links to the other scanner pages, the Free Price Check page and the grading guides.

## Keeping everything connected
- Homepage: add a "Scanners" group to the menu, plus a row of links near the bottom.
- FAQ: add a short "Scan by card type" list.
- Footer: add the five pages so every page links to them.
- Sitemap: add the five addresses.
- Sign-up checks: confirm that sign-up from each page ends on the price scan, that signing in does the same, and that the sign-up still counts in your admin funnel.

## Technical details
- `src/lib/scannerPages.ts` holds the five page configs (slug, title, meta description, heading, intro, FAQs). A small test checks that the slugs are unique and that every CTA builds `/auth?mode=signup&next=/scan?mode=price`.
- `src/pages/ScannerLanding.tsx` renders a config by reusing `SEO`, `ScanShowcase`, `PromoVideoCard` and `Footer`. Each page has its own self-canonical and BreadcrumbList JSON-LD.
- Explicit `<Route>`s go in `App.tsx` above the catch-all. Add links in `Landing.tsx`, `FAQ.tsx` and `Footer.tsx`, and add the entries to `public/sitemap.xml` without lastmod.
- Play link: `https://play.google.com/store/apps/details?id=www.mycollectai.com`.
- Check with Playwright: each page loads, and the CTA reaches `/auth` with the right `next`.
- Everything reaches Google after you publish. I'll resubmit the sitemap in Search Console at that point.
