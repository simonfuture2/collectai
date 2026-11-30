// Weekly automatic "What's new in TCG" post, built only from our PriceCharting data.
// AI writes the title and intro from those numbers; it never picks cards or prices.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { callClaude, ClaudeError, parseJsonFromText } from "../_shared/claude.ts";
import { enoughData, isSingleCard, movers, postSlug, usd, weekStart, type PricePoint } from "../_shared/blogRules.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const J = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const GAME = { key: "pokemon", label: "Pokémon", category: "pokemon-cards" };

const cardName = (r: any) => String(r.product_name);
const point = (r: any): PricePoint => ({ id: Number(r.id), name: cardName(r), set: String(r.console_name ?? "").replace(/^Pokemon /, ""), cents: r.loose_price });

async function finish(result: unknown, paused?: string) {
  await db.from("blog_job_state").update({ locked_until: null, last_run_at: new Date().toISOString(), last_result: result as any, ...(paused ? { paused_reason: paused } : {}) }).eq("id", 1);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authFailure = authenticateCronRequest(request);
  if (authFailure) {
    const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } } });
    const { data: u } = await user.auth.getUser();
    const { data: ok } = u?.user ? await db.rpc("is_admin", { _user_id: u.user.id }) : { data: false };
    if (!ok) return new Response("Unauthorized", { status: 401, headers: corsHeaders });
  }

  const { data: got } = await db.rpc("blog_job_acquire");
  if (!got) return J({ skipped: "already running or paused" });

  try {
    const week = weekStart(new Date());
    const slug = postSlug(GAME.key, week);
    const { data: exists } = await db.from("blog_posts").select("id").eq("slug", slug).maybeSingle();
    if (exists) { await finish({ skipped: "already posted", slug }); return J({ skipped: "already posted", slug }); }

    // Newest sets (excluding promos) and their most valuable single cards.
    const today = new Date().toISOString().slice(0, 10);
    const { data: recent } = await db.from("pricecharting_catalog").select("console_name, release_date")
      .eq("category", GAME.category).lte("release_date", today).not("console_name", "ilike", "%promo%")
      .order("release_date", { ascending: false }).limit(3000);
    const sets: { set: string; releaseDate: string }[] = [];
    for (const r of recent ?? []) {
      if (r.console_name && !sets.some((s) => s.set === r.console_name)) sets.push({ set: r.console_name, releaseDate: r.release_date });
      if (sets.length >= 3) break;
    }
    const chase: PricePoint[] = [];
    for (const s of sets) {
      const { data: rows } = await db.from("pricecharting_catalog").select("id, product_name, console_name, loose_price")
        .eq("console_name", s.set).not("loose_price", "is", null).order("loose_price", { ascending: false }).limit(30);
      chase.push(...(rows ?? []).filter((r) => isSingleCard(cardName(r))).slice(0, 5).map(point));
    }
    if (!enoughData(chase)) { await finish({ skipped: "not enough data", week }); return J({ skipped: "not enough data" }); }

    // Week-over-week movers against last post's snapshot of the most valuable cards.
    const { data: top } = await db.from("pricecharting_catalog").select("id, product_name, console_name, loose_price")
      .eq("category", GAME.category).not("loose_price", "is", null).order("loose_price", { ascending: false }).limit(800);
    const snapshot = (top ?? []).filter((r) => isSingleCard(cardName(r))).slice(0, 300).map(point);
    const { data: last } = await db.from("blog_posts").select("snapshot").eq("game", GAME.key).lt("week_start", week).order("week_start", { ascending: false }).limit(1).maybeSingle();
    const { risers, fallers } = movers(((last?.snapshot as any)?.cards ?? []) as PricePoint[], snapshot);
    const mostValuable = snapshot.slice(0, 5);

    const data = {
      newestSetsInOurData: sets.map((s) => `${s.set.replace(/^Pokemon /, "")} (released ${s.releaseDate})`),
      chase: chase.map((c) => `${c.name} (${c.set}) ${usd(c.cents)}`),
      risers: risers.map((m) => `${m.name} ${usd(m.prevCents)} → ${usd(m.cents)} (+${m.pct}%)`),
      fallers: fallers.map((m) => `${m.name} ${usd(m.prevCents)} → ${usd(m.cents)} (${m.pct}%)`),
      mostValuable: mostValuable.map((c) => `${c.name} (${c.set}) ${usd(c.cents)}`),
    };
    let title = `${GAME.label} card market: week of ${week}`;
    let intro = `This week's look at the ${GAME.label} market from PriceCharting data: chase cards from the newest sets${risers.length || fallers.length ? ", the biggest price moves" : ""} and the most valuable singles right now.`;
    try {
      const r = await callClaude({
        task: "BLOG_SUMMARY",
        system: "You write short, plain market recaps for card collectors. Use ONLY the facts and numbers given. Never add cards, prices, sales, news, predictions or statistics that are not in the data. No hype words. Do not claim anything happened this week except price changes listed as risers/fallers; sets are the newest in our data with their release dates. Prices are current PriceCharting ungraded values. Reply with JSON only: {\"title\": string under 70 chars, \"intro\": string of 2-3 sentences under 70 words}.",
        messages: [{ role: "user", content: `Game: ${GAME.label}. Week of ${week}.\nData:\n${JSON.stringify(data, null, 1)}` }],
      });
      const j = parseJsonFromText(r.text);
      if (typeof j.title === "string" && j.title.length > 5) title = j.title.slice(0, 90);
      if (typeof j.intro === "string" && j.intro.length > 20) intro = j.intro.slice(0, 600);
    } catch (e) {
      if (e instanceof ClaudeError && (e.status === 401 || e.status === 402 || e.status === 403)) {
        await finish({ error: `AI ${e.status}` }, `AI service refused (${e.status}); fix billing/key, then clear the pause`);
        return J({ paused: true }, 200);
      }
      console.warn("[blog-weekly] AI intro failed, using plain intro", String(e));
    }

    const sections = [
      { type: "cards", heading: "Chase cards from the newest sets", items: chase },
      ...(risers.length ? [{ type: "movers", heading: "Biggest risers this week", items: risers }] : []),
      ...(fallers.length ? [{ type: "movers", heading: "Biggest drops this week", items: fallers }] : []),
      { type: "cards", heading: "Most valuable singles right now", items: mostValuable },
      { type: "sets", heading: "Newest sets", items: sets.map((s) => ({ set: s.set.replace(/^Pokemon /, ""), releaseDate: s.releaseDate })) },
    ];
    const { error } = await db.from("blog_posts").insert({ slug, game: GAME.key, week_start: week, title, summary: intro, sections, snapshot: { cards: snapshot } });
    if (error) throw error;
    await finish({ posted: slug });
    return J({ posted: slug });
  } catch (e) {
    await finish({ error: String((e as Error)?.message ?? e) });
    return J({ error: "Blog post failed" }, 500);
  }
});
