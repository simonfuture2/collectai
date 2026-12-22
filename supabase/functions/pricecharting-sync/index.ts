// Nightly import of PriceCharting's price file into public.pricecharting_catalog, then a refresh of saved cards.
// The function downloads the file and hands it to the database in slices of whole lines (pc_import_chunk reads
// the columns), because parsing 99k products here runs past the function's memory and CPU limits.
// Each run is logged in pc_import_runs. Called by the managed schedule or by hand with the sync secret.

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { fetchProductById, normalizeLadder } from "../_shared/pricecharting.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { splitFile, headerProblem, countRows, fileProblem, importProblem, startDecision } from "./rules.ts";
import { liveRefreshDue, refreshDecision, type Ladder } from "../_shared/pcValuation.ts";

const LIVE_REFRESH_CAP = 150;
const SPORTS_RE = /sport|baseball|basketball|football|hockey|soccer/i;

// Cards whose product isn't in the stored list: throttled live API, at most once per 7 days.
async function refreshLiveOnlyCards(supabase: any, deadline: number) {
  const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data: cards } = await supabase
    .from("cards")
    .select("id, user_id, category, pricecharting_id, pc_synced_at, analysis_depth, ai_analysis, estimated_value_low, estimated_value_high")
    .not("pricecharting_id", "is", null)
    .or(`pc_synced_at.is.null,pc_synced_at.lt.${cutoff}`)
    .order("pc_synced_at", { ascending: true, nullsFirst: true })
    .limit(LIVE_REFRESH_CAP * 3);
  if (!cards?.length) return { checked: 0, refreshed: 0, revalued: 0 };
  const ids = [...new Set(cards.map((c: any) => c.pricecharting_id))];
  const { data: inCatalog } = await supabase.from("pricecharting_catalog").select("id").in("id", ids);
  const stored = new Set((inCatalog || []).map((r: any) => Number(r.id)));
  const due = cards.filter((c: any) => !stored.has(Number(c.pricecharting_id)) && liveRefreshDue(c.pc_synced_at)).slice(0, LIVE_REFRESH_CAP);
  let refreshed = 0, revalued = 0;
  for (const c of due) {
    if (Date.now() > deadline) break; // the rest are picked up tomorrow (oldest first)
    const row = await fetchProductById(c.pricecharting_id, SPORTS_RE.test(String(c.category || "")));
    if (!row) continue;
    const ladder = normalizeLadder(row) as Ladder;
    const d = refreshDecision(c, ladder);
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { pc_prices: ladder, pc_synced_at: now };
    if (d.revalue) {
      patch.estimated_value_low = d.low;
      patch.estimated_value_high = d.high;
      if (c.ai_analysis) patch.ai_analysis = { ...c.ai_analysis, pcValue: d.value, pcLadder: ladder, estimatedValueLow: d.low, estimatedValueHigh: d.high };
    }
    const { error } = await supabase.from("cards").update(patch).eq("id", c.id);
    if (error) { console.error("[pricecharting-sync] live update", c.id, error.message); continue; }
    refreshed++;
    if (d.revalue) {
      await supabase.from("price_history").insert({
        card_id: c.id, user_id: c.user_id, source: "pricecharting",
        median_price: d.value, low_price: d.value, high_price: d.value, price_count: 1, raw_prices: [d.value],
      });
      revalued++;
    }
  }
  return { checked: due.length, refreshed, revalued };
}

const CATEGORIES = [
  "pokemon-cards",
  "magic-cards",
  "yugioh-cards",
  "onepiece-cards",
  "lorcana-cards",
  "dragon-ball-cards",
  "video-games",
];

// What the nightly run imports. Only Pokémon is in the stored list (Simon's choice); other guides run on request with category.
const DAILY_CATEGORIES = ["pokemon-cards"];

const BASE = "https://www.pricecharting.com/price-guide/download-custom";
const LIVE_BUDGET_MS = 110_000; // whole run stays inside the function's time limit

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function importCategory(supabase: any, apiKey: string, category: string, force: boolean) {
  const started = Date.now();
  const since = new Date(started - 36 * 3_600_000).toISOString();
  const { data: recent, error: recentErr } = await supabase
    .from("pc_import_runs").select("status, started_at").eq("category", category).gte("started_at", since);
  if (recentErr) throw new Error(recentErr.message);
  const decision = startDecision(recent || [], new Date(), force);
  if (decision !== "run") return { category, skipped: decision };

  const { data: run, error: runErr } = await supabase.from("pc_import_runs").insert({ category }).select("id").single();
  if (runErr) throw new Error(runErr.message);
  const finish = async (error: string | null) => {
    await supabase.from("pc_import_runs")
      .update({ status: error ? "failed" : "ok", error, finished_at: new Date().toISOString() }).eq("id", run.id);
  };

  try {
    const { count: previousRows } = await supabase
      .from("pricecharting_catalog").select("id", { count: "exact", head: true }).eq("category", category);

    const res = await fetch(`${BASE}?t=${encodeURIComponent(apiKey)}&category=${encodeURIComponent(category)}`);
    if (!res.ok) throw new Error(`PriceCharting answered ${res.status}`);
    const { header, chunks } = splitFile(await res.text());
    const expectedRows = countRows(chunks);
    const problem = headerProblem(header) || fileProblem(expectedRows, previousRows ?? 0);
    if (problem) throw new Error(problem);

    for (let i = 0; i < chunks.length; i++) {
      const args = { p_run: run.id, p_category: category, p_header: header, p_body: chunks[i] };
      let { error } = await supabase.rpc("pc_import_chunk", args);
      if (error) ({ error } = await supabase.rpc("pc_import_chunk", args)); // one retry; saving a slice twice is harmless
      if (error) throw new Error(`Slice ${i + 1} of ${chunks.length}: ${error.message}`);
    }

    const { data: totals } = await supabase
      .from("pc_import_runs").select("file_rows, saved_rows, skipped_rows").eq("id", run.id).single();
    const result = { fileRows: totals?.file_rows ?? 0, savedRows: totals?.saved_rows ?? 0, skippedRows: totals?.skipped_rows ?? 0 };
    const failed = importProblem({ ...result, expectedRows });
    await finish(failed);
    console.log(`[pricecharting-sync] ${category}: ${JSON.stringify(result)} ms=${Date.now() - started}${failed ? ` FAILED ${failed}` : ""}`);
    return failed ? { category, runId: run.id, ...result, error: failed } : { category, runId: run.id, ...result };
  } catch (err) {
    const msg = ((err as Error)?.message ?? String(err)).slice(0, 500);
    console.error(`[pricecharting-sync] ${category}: failed`, msg);
    await finish(msg);
    return { category, runId: run.id, error: msg };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  // Callers: the managed nightly schedule, or a hand run with the sync secret.
  const expectedSecret = Deno.env.get("PRICECHARTING_SYNC_SECRET");
  const providedSecret = req.headers.get("x-internal-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expectedSecret || providedSecret !== expectedSecret) {
    const authFailure = authenticateCronRequest(req);
    if (authFailure) return authFailure;
  }

  const started = Date.now();
  try {
    const apiKey = Deno.env.get("PRICECHARTING_API_KEY");
    if (!apiKey) return json({ ok: false, error: "PRICECHARTING_API_KEY not configured" }, 500);

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Options come from the query string or the JSON body: category, force, refreshOnly.
    const params = new URL(req.url).searchParams;
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const opt = (k: string) => params.get(k) ?? (body?.[k] != null ? String(body[k]) : null);
    const force = opt("force") === "true";
    const only = opt("category");
    const refreshOnly = opt("refreshOnly") === "true";
    if (only && !CATEGORIES.includes(only)) return json({ ok: false, error: "Unknown category" }, 400);

    const results: any[] = [];
    for (const category of refreshOnly ? [] : only ? [only] : DAILY_CATEGORIES) {
      results.push(await importCategory(supabase, apiKey, category, force));
    }
    const failed = results.some((r) => r.error);
    // The second nightly run is only a retry: when today's import already succeeded, nothing is refreshed twice.
    if (results.length && results.every((r) => r.skipped)) return json({ ok: true, results });

    // Refresh saved cards from the stored list (database only), then cards outside it through the live API.
    const { data: cardRefresh, error: refreshErr } = await supabase.rpc("pc_refresh_cards_from_catalog");
    if (refreshErr) console.error("[pricecharting-sync] card refresh failed", refreshErr.message);
    let liveRefresh: unknown = null;
    try {
      liveRefresh = await refreshLiveOnlyCards(supabase, started + LIVE_BUDGET_MS);
    } catch (err) {
      console.error("[pricecharting-sync] live refresh failed", (err as Error)?.message);
    }
    const refreshed = { stored: refreshErr ? { error: refreshErr.message } : cardRefresh, live: liveRefresh };
    for (const r of results) {
      if (r.runId) await supabase.from("pc_import_runs").update({ cards_refreshed: refreshed }).eq("id", r.runId);
    }
    console.log("[pricecharting-sync] DONE", JSON.stringify({ results, refreshed }));

    // A failed import answers 500 so the schedule's history shows it.
    return json({ ok: !failed && !refreshErr, results, cardRefresh, liveRefresh }, failed || refreshErr ? 500 : 200);
  } catch (err) {
    const msg = (err as Error)?.message ?? String(err);
    console.error("[pricecharting-sync] fatal", msg);
    return json({ ok: false, error: msg }, 500);
  }
});
