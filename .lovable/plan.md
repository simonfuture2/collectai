# Finish Google fixes and put the webinar and blog on the homepage

## Already in place
- The webinar sign-up page exists at /webinar/grading and already plays this video (vimeo.com/1246374503). Visitors give their name and email, then watch. No new page needed.
- The homepage footer already links to "What's New in TCG" (blog), "Free Grading Webinar", "Grading Guides" and the "TAG Grading Guide".
- Done this session, not live yet: a fuller page list for Google (blog posts, webinar, grading guides), a clearer homepage title and description, the alternate spellings of MyCollectAI, and blog, guide and webinar links in the homepage menu.

## Still to do
1. **Webinar box on the homepage**: a band above the footer reading "Free training: Is your card worth grading?" with a "Watch the free webinar" button to /webinar/grading. Clicks are tracked as webinar sign-up traffic.
2. **Blog box on the homepage**: the 3 newest blog posts with a "See all posts" link.
3. **Footer**: show a "Learn" group (Blog, Free Grading Webinar, Grading Guides) on every page, phone included.
4. **Tell Google**: resubmit the page list in Search Console, after you publish so Google reads the new version.
5. Check on the homepage that the webinar, blog and footer links open the right pages.

## Technical details
- src/pages/Landing.tsx: add the webinar CTA section and a TanStack Query read of the 3 newest published blog_posts.
- Footer.tsx: make sure the links aren't hidden on small screens.
- Sitemap submit: PUT sites/sc-domain:mycollectai.com/sitemaps/https://mycollectai.com/sitemap.xml after publish.
