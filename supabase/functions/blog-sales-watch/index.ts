// Watches Goldin's public pages for new TCG sales and posts "Sale news" to the blog.
// AI only extracts facts; saleNewsRules.verifySale checks each one appears in the source text.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { callClaude, parseJsonFromText } from "../_shared/claude.ts";
import { weekStart } from "../_shared/blogRules.ts";
import { isRecentSale, mentionsGoldin, priceCents, saleSlug, saleSourceId, tcgGame, underDailyCap, verifySale, type SaleFacts } from "../_shared/saleNewsRules.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type Doc = { text: string; url: string; label: string; news: boolean };

async function fc(path: string, body: unknown) {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) throw new Error("FIRECRAWL_API_KEY not configured");
  const r = await fetch(`https://api.firecrawl.dev/v2/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`Firecrawl ${r.status}: ${t.slice(0, 200)}`);
  return JSON.parse(t);
}

/** A source is a page URL, or "search:<query>" for news articles reporting Goldin sales from the past week. */
async function load(src: { name: string; url: string }): Promise<Doc[]> {
  if (src.url.startsWith("search:")) {
    const j = await fc("search", { query: src.url.slice(7), limit: 6, tbs: "qdr:w", sources: ["news"], scrapeOptions: { formats: ["markdown"], onlyMainContent: true } });
    const rows = [...(j?.data?.news ?? []), ...(j?.data?.web ?? [])];
    return rows.filter((r: any) => r.url && !/google\.[a-z.]+\/url/.test(r.url) && (r.markdown ?? "").length > 200)
      .map((r: any) => ({ text: String(r.markdown).slice(0, 30000), url: r.url, label: `${new URL(r.url).hostname.replace(/^www\./, "")}, reporting Goldin`, news: true }));
  }
  return [{ text: await scrape(src.url), url: src.url, label: "Goldin", news: false }];
}

async function scrape(url: string): Promise<string> {
  const key = Deno.env.get("FIRECRAWL_API_KEY");
  if (!key) throw new Error("FIRECRAWL_API_KEY not configured");
  const r = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, waitFor: 2000 }),
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Firecrawl ${r.status}: ${body.slice(0, 200)}`);
  const md = JSON.parse(body)?.data?.markdown ?? "";
  if (md.length < 200) throw new Error("page empty or blocked");
  return md.slice(0, 40000);
}

const SYSTEM = `You extract completed auction SALES of trading card game cards (Pokémon, One Piece, Magic: The Gathering, Yu-Gi-Oh!, Lorcana) from an auction house's page text.
Rules: copy every value EXACTLY as written in the text (same words, same price format). Only include sales that already happened ("sold", "realized", "hammer"), not upcoming lots, estimates or bids. Skip sports, comics and anything else. Never add facts.
For each sale also copy the sentence or caption it came from as "quote", exactly.
Reply JSON only: {"sales":[{"cardName":string,"priceText":string,"year":string|null,"grade":string|null,"saleDate":string|null,"quote":string,"url":string|null}]}`;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authFailure = authenticateCronRequest(request);
  if (authFailure) {
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } } });
    const { data: u } = await user.auth.getUser();
    const { data: ok } = u?.user ? await db.rpc("is_admin", { _user_id: u.user.id }) : { data: false };
    if (!ok) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
  }

  const today = new Date().toISOString().slice(0, 10);
  const { count } = await db.from("blog_posts").select("id", { count: "exact", head: true }).eq("kind", "sale").gte("created_at", `${today}T00:00:00Z`);
  let postedToday = count ?? 0;
  const { data: sources } = await db.from("blog_sources").select("id, name, url").eq("enabled", true);
  const log: any[] = [];

  for (const s of sources ?? []) {
    if (!underDailyCap(postedToday)) break;
    let docs: Doc[];
    try { docs = await load(s); if (!docs.length) throw new Error("no results"); }
    catch (e) {
      await db.from("blog_sources").update({ last_checked_at: new Date().toISOString(), last_error: String((e as Error).message).slice(0, 300) }).eq("id", s.id);
      log.push({ source: s.name, error: String((e as Error).message) });
      continue;
    }
    await db.from("blog_sources").update({ last_checked_at: new Date().toISOString(), last_error: null }).eq("id", s.id);
    for (const doc of docs) {
    if (!underDailyCap(postedToday)) break;
    const text = doc.text;
    if (!tcgGame(text) || !mentionsGoldin(text)) { log.push({ source: doc.url, skipped: "no Goldin TCG mentions" }); continue; }

    let sales: (SaleFacts & { quote: string; url?: string | null })[] = [];
    try {
      const r = await callClaude({ task: "SALE_EXTRACT", system: SYSTEM, messages: [{ role: "user", content: `Source: ${doc.url}\n\n${text}` }] });
      sales = parseJsonFromText(r.text)?.sales ?? [];
    } catch (e) { log.push({ source: s.name, error: `AI: ${String(e).slice(0, 120)}` }); continue; }

    for (const f of sales.slice(0, 10)) {
      if (!underDailyCap(postedToday)) break;
      const check = verifySale(f, text);
      if (doc.news && !isRecentSale(f.saleDate, new Date())) { log.push({ source: doc.url, card: f.cardName, rejected: "no recent sale date" }); continue; }
      if (!check.ok || !f.quote || !text.toLowerCase().includes(f.quote.toLowerCase().slice(0, 40))) { log.push({ source: s.name, card: f.cardName, rejected: check.reason ?? "quote not in source" }); continue; }
      const sourceId = saleSourceId(f);
      const { data: dup } = await db.from("blog_posts").select("id").eq("source_id", sourceId).maybeSingle();
      if (dup) continue;
      const game = tcgGame(`${f.cardName} ${f.quote}`) ?? tcgGame(text)!;
      const sourceUrl = f.url && /^https:\/\/(www\.)?(goldin\.co|x\.com|twitter\.com|instagram\.com)\//.test(f.url) ? f.url : doc.url;

      // Optional: today's value of the same card, only when exactly one catalog row matches.
      let pc: any = null;
      const { data: rows } = await db.from("pricecharting_catalog").select("id, product_name, console_name, loose_price, graded_price").ilike("product_name", f.cardName).limit(2);
      if (rows?.length === 1) pc = { id: rows[0].id, name: rows[0].product_name, set: rows[0].console_name, cents: rows[0].loose_price, gradedCents: rows[0].graded_price };

      const what = [f.year, f.cardName, f.grade].filter(Boolean).join(" ");
      const short = f.cardName.length > 70 ? f.cardName.slice(0, 70).replace(/\s+\S*$/, "") + "…" : f.cardName;
      const title = `${short} sells for ${f.priceText} at Goldin`;
      const summary = `Goldin reported that ${what} sold for ${f.priceText}${f.saleDate ? ` (${f.saleDate})` : ""}. Here are the details as reported, with a link to the original.`;
      const sections = [{ type: "sale", heading: "The sale", items: [{ name: what, priceText: f.priceText, cents: priceCents(f.priceText), saleDate: f.saleDate ?? null, quote: f.quote, source: doc.label }] },
        ...(pc ? [{ type: "cards", heading: "What this card is worth today", items: [pc] }] : [])];
      const { error } = await db.from("blog_posts").insert({ kind: "sale", slug: saleSlug(f, today), game, week_start: weekStart(new Date()), title, summary, sections, snapshot: {}, source_url: sourceUrl, source_id: sourceId });
      if (error) { log.push({ card: f.cardName, error: error.message }); continue; }
      postedToday++;
      log.push({ source: doc.url, posted: title });
    }
    }
  }
  return J({ postedToday, log });
});
