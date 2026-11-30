// Generates public/sitemap.xml from the app's public route list. Runs predev/prebuild.
import { writeFileSync } from "fs";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";
import { GRADING_GUIDES } from "../src/lib/gradingGuides";

const BASE_URL = "https://mycollectai.com";
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://irncxwszrawrndsdaqel.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlybmN4d3N6cmF3cm5kc2RhcWVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY2OTYwMTYsImV4cCI6MjA4MjI3MjAxNn0.fK4HpBZySrtolmwmfxQAz9k1kR9mR7CUb80zRj9cDzY";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  /** Only from a real page-specific date; never build time. */
  lastmod?: string;
}

const staticEntries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/watch", changefreq: "weekly", priority: "0.8" },
  { path: "/how-it-works", changefreq: "monthly", priority: "0.8" },
  { path: "/pricing", changefreq: "monthly", priority: "0.9" },
  { path: "/marketplace", changefreq: "daily", priority: "0.9" },
  { path: "/faq", changefreq: "monthly", priority: "0.7" },
  { path: "/about", changefreq: "monthly", priority: "0.6" },
  { path: "/price-check", changefreq: "monthly", priority: "0.9" },
  { path: "/partners", changefreq: "monthly", priority: "0.6" },
  { path: "/free-guide", changefreq: "monthly", priority: "0.6" },
  { path: "/blog", changefreq: "weekly", priority: "0.8" },
  { path: "/webinar/grading", changefreq: "monthly", priority: "0.7" },
  { path: "/grading", changefreq: "monthly", priority: "0.7" },
  ...GRADING_GUIDES.filter((g) => g.status === "live").map((g) => ({ path: `/grading/${g.slug}`, changefreq: "monthly" as const, priority: "0.6" })),
  { path: "/install", changefreq: "monthly", priority: "0.5" },
  { path: "/auth", changefreq: "yearly", priority: "0.4" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/refund", changefreq: "yearly", priority: "0.3" },
  // Note: /scan, /dashboard, /collection, /pack-rip, /achievements, /wallets,
  // /card/:id, /marketplace/list/:cardId, /checkout/* are user-private (noindex)
  // and intentionally omitted from the sitemap.
];

async function fetchDynamicEntries(): Promise<SitemapEntry[]> {
  const dynamic: SitemapEntry[] = [];
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // Active marketplace listings — publicly browsable detail pages.
    const { data: listings } = await supabase
      .from("marketplace_listings")
      .select("id")
      .eq("status", "active")
      .limit(5000);
    for (const l of listings ?? []) {
      dynamic.push({ path: `/marketplace/${l.id}`, changefreq: "daily", priority: "0.7" });
    }

    // Published blog posts (weekly recaps and sale news).
    const { data: posts } = await supabase
      .from("blog_posts")
      .select("slug, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(5000);
    for (const p of posts ?? []) {
      dynamic.push({ path: `/blog/${p.slug}`, changefreq: "monthly", priority: "0.6", lastmod: String(p.created_at).slice(0, 10) });
    }

    // Active partner shop pages (non-active ones are noindex).
    const { data: shops } = await supabase.from("partner_shops").select("slug").eq("status", "active").limit(1000);
    for (const sh of shops ?? []) dynamic.push({ path: `/s/${sh.slug}`, changefreq: "monthly", priority: "0.5" });

    // Public collector profiles.
    const { data: profiles } = await supabase
      .from("profiles")
      .select("public_collection_slug")
      .eq("public_collection_enabled", true)
      .not("public_collection_slug", "is", null)
      .limit(5000);
    for (const p of profiles ?? []) {
      if (p.public_collection_slug) {
        dynamic.push({ path: `/u/${p.public_collection_slug}`, changefreq: "weekly", priority: "0.5" });
      }
    }
  } catch (err) {
    console.warn("sitemap: skipping dynamic entries —", (err as Error).message);
  }
  return dynamic;
}

const entries: SitemapEntry[] = [...staticEntries, ...(await fetchDynamicEntries())];

const xml = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
  ...entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ].filter(Boolean).join("\n")
  ),
  `</urlset>`,
].join("\n");

writeFileSync(resolve("public/sitemap.xml"), xml);
console.log(`sitemap.xml written (${entries.length} entries)`);
