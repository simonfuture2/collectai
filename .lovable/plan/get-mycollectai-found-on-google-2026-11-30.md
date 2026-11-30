# Get MyCollectAI found on Google

## What we know now
- Google has the homepage: Search Console says "Submitted and indexed", last crawled Nov 25. In the last 28 days it showed up 17 times in search (average position about 4.6) with 1 click.
- So the site isn't blocked. Google just doesn't treat "MyCollectAI" as a clear brand yet, and only a few pages are indexed.
- The live sitemap has 16 pages. It's missing the blog, blog posts, the grading webinar, the grading guides, the showcase and active partner shop pages.
- The page title says "SI Card Grading", not "AI", which doesn't match what people search for.

## Steps
1. **Complete sitemap**: add /blog and every published blog post, /webinar/grading, /grading and each grading guide, /showcase and active partner shop pages (/s/...). Keep private pages out. Add a last-updated date only where a page has a real one (blog posts, guides).
2. **Make the brand obvious to Google**:
   - Homepage title and description start with the exact name: "MyCollectAI – AI Card Scanner, Grading & Price Checker".
   - Organization and WebSite details on the homepage with the name, alternate spellings ("MyCollectAi", "My Collect AI", "Collect AI"), logo and official social profiles.
   - A visible "MyCollectAI" heading on the homepage.
3. **Make pages readable without JavaScript**: give each public page its own title, description and main heading in the first HTML Google gets, so blog and guide pages don't all look like the homepage.
4. **Internal links**: link the blog, guides and webinar from the homepage and top menu, so Google finds them from the main page.
5. **Tell Google**: resubmit the sitemap in Search Console and ask Google to re-crawl the homepage and blog (I'll do this through the connection if it allows, otherwise I'll give you two clicks to do).
6. **Things only you can do** (most important for brand searches):
   - Create a free Google Business Profile for MyCollectAI.
   - Put the mycollectai.com link in the bio of every social account, the Google Play listing and the Vimeo webinar.
   - Ask partner shops and anyone who mentions us to link to mycollectai.com.

## What to expect
Google usually takes a few days to a few weeks to re-crawl. Brand searches tend to improve once other sites and profiles link to the domain.

## Technical details
- scripts/generate-sitemap.ts: add the static routes and query blog_posts (published), partner_shops (active) and the grading guide slugs; `<lastmod>` only from blog_posts.updated_at/created_at and guide dates; never build time.
- index.html: fix the title/description, add Organization + WebSite JSON-LD with `alternateName` and `sameAs`.
- Check that SEO.tsx sets a canonical and a unique title on /blog/:slug, /grading/:slug and /webinar/grading; noindex stays on private routes.
- Search Console: sitemap submit via the GSC connector (PUT sites/{site}/sitemaps/{url}).
