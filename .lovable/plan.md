# Clean up the Resources menu and site navigation

## What I found

- **Repeated titles:** "Grading Guides" appears twice in the Resources menu and twice in the phone menu. "How It Works" appears twice in the footer.
- **Blog link:** the blog is in the menu, but it is labelled "What's New in TCG" and sits in the middle of the list, so it is easy to miss.
- **No grouping that makes sense:** the menu is one long list of 13 links under two headings, with "Become a Beta Tester" filed under "Scanners".
- **Phone menu is different from the desktop menu:** it has no headings, a different order, and is missing the grading webinar and the beta tester page.
- **Other pages each have their own small top bar:** FAQ, Pricing, Grading Guides, Watch, the scanner pages, the blog and others each show a different set of links, so the blog and Resources can't be reached from most of them without going back to the homepage.
- **Footer:** the FAQ and About links sit under "Legal", and "Learn" has 12 links with scanner pages mixed in.

## What I will change

### 1. One menu, used everywhere

One shared list of links, used by the homepage menu, the phone menu and the footer, so a title can never appear twice or drift apart again.

Top bar on desktop:

```text
Logo   Scanners v   Resources v   Blog   Pricing   Partners   [Sign In] [Sign up free]
```

**Scanners**
- Free Price Check
- Pokémon Card Scanner
- Pokémon Card Value Checker
- Sports Card Scanner
- One Piece Card Scanner
- Card Scanner App

**Resources**
- Learn: How It Works, Grading Guides, Free Grading Webinar, FAQ
- Watch: Videos
- More: Become a Beta Tester, Verify a certificate, Marketplace (hidden in the Android app, as today)

**Blog** becomes its own top-level link, named "Blog".

### 2. Phone menu matches

The same groups with small headings, in the same order, with "Sign up free" at the top and "Sign In" at the bottom.

### 3. Same top bar on every public page

FAQ, Pricing, Grading Guides, Watch, the scanner pages, the beta tester page, the free price check page, Partners, Verify, the free guide, the webinar, the blog, How It Works and About all get the same top bar as the homepage. Each page keeps its own content and buttons below it.

### 4. Footer tidy-up

```text
Product        Scanners               Learn                  Company     Legal
Scan           Free Price Check       How It Works           About       Terms
Pricing        Pokémon Card Scanner   Grading Guides         Partners    Privacy
Dashboard      Pokémon Card Value     Free Grading Webinar   Beta Tester Refund
Marketplace    Sports Card Scanner    Blog                   Contact
Videos         One Piece Scanner      FAQ
               Card Scanner App
```

No link appears twice. The existing "Connect" social links stay as they are.

### 5. Check every link

- An automatic check that every link in the menus and footer points to a page that exists, and that no title or address is repeated.
- Open each menu on desktop and phone size in a browser and click through every link.
- Confirm "Sign up free" and "Sign In" still lead to sign-up and then on to the free price scan, as they do now.

## What stays the same

- Page addresses, so Google's saved links and the sitemap keep working.
- The blog page title "What's new in TCG" on the blog itself; only the menu label changes to "Blog".
- Sign-up, sign-in and the signed-in app menus.

## Technical details

- New `src/lib/siteNav.ts`: nav groups and footer columns as data, scanner entries mapped from `SCANNER_PAGES`; `isAndroidApp()` filter for Marketplace. Adjacent test checks unique labels/paths and that each path matches a route pattern listed in the test.
- New `src/components/PublicHeader.tsx` (desktop dropdowns + mobile sheet) extracted from `src/pages/Landing.tsx`; used in Landing, `LegalPageLayout`, FAQ, Pricing, GradingGuides, Watch, ScannerLanding, BetaTesters, PriceCheckLanding, PartnerSignup, Verify, FreeGuide, GradingWebinar. Pages keep any page-specific actions beneath it.
- `src/components/Footer.tsx` renders from the same data.
- Add a rule to `AGENTS.md`: public nav and footer links come only from `siteNav.ts`.
- Browser check at 1280 and 390 widths.

## Optional ideas

- Show the three latest blog posts inside the Resources menu.
- Add a "Blog" link to the signed-in app menu.
