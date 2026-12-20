// Price Check: fast photo → identification → PriceCharting candidates with full grade ladder.
// Never deducts credits and never writes to public.cards.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { geminiVisionJson, lastGeminiFailure } from "../_shared/gemini.ts";
import {
  fetchProductById,
  normalizeLadder,
  scoreSetName,
  searchCatalogCandidates,
  searchProducts,
  type PriceLadder,
} from "../_shared/pricecharting.ts";
import { buildChaseFromCatalog } from "../_shared/sealed.ts";
import { classifyScan, rejectionText, scanSchema, SCAN_PROMPT } from "../_shared/scanRejection.ts";
import { normLanguage, slabRung, type Slab } from "./ranking.ts";
import { belongsToGame, GAME_CATEGORIES, matchLevel, normalizeGame, normalizeNumber, productNumber, finishOf, samePrinting, matchingOptions, MATCH_NONE_TEXT, type PrintedCard } from "../_shared/cardMatching.ts";

const HOURLY_LIMIT = 100;
const DAILY_LIMIT = 400;
export const hourlyLimitMessage = () => `You've reached ${HOURLY_LIMIT} price checks this hour. Try again in a few minutes.`;
export const dailyLimitMessage = () => `You've reached today's limit of ${DAILY_LIMIT} price checks. Try again tomorrow.`;
const MAX_CANDIDATES = 8;
const SPORTS = new Set(["baseball-cards", "basketball-cards", "football-cards", "hockey-cards", "soccer-cards"]);

const Body = z.object({
  imagePath: z.string().min(3).max(500),
  category: z.string().max(60).optional(),
  packRipId: z.string().uuid().optional(),
  lab: z.boolean().optional(),
  language: z.enum(["any", "english", "japanese", "korean", "chinese"]).optional(),
});

type Reading = PrintedCard & { slab?: Slab };

type Candidate = {
  productId: number; name: string; set: string | null; number: string | null;
  ladder: PriceLadder; url: string; score: number; from: "catalog" | "api";
  parallel?: string | null; rank?: number; japanese?: boolean; matchLevel?: "EXACT" | "PARTIAL";
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const numberOf = productNumber;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const t0 = performance.now();
  const timings: Record<string, number> = {};
  const mark = (step: string, since: number) => {
    timings[step] = Math.round(performance.now() - since);
    console.log(`[price-check] ${step} ${timings[step]}ms`);
  };

  // 1. Auth
  let t = performance.now();
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: claimsErr } = await userClient.auth.getClaims(authHeader.slice(7));
  if (claimsErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);
  const userId = claims.claims.sub as string;

  const raw = await req.json().catch(() => null);
  if (raw?.action) return handleAction(raw, userId);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { imagePath, category: catInput, packRipId, lab: labReq, language: langHint } = parsed.data;
  if (!imagePath.startsWith(`${userId}/`) || imagePath.includes("..")) {
    return json({ error: "Image must be in your own folder" }, 403);
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [allowed, hourCount, dayCount, signed, hourRejects, dayRejects] = await Promise.all([
    admin.rpc("can_use_price_check", { _uid: userId }),
    admin.from("price_checks").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", hourAgo),
    admin.from("price_checks").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayAgo),
    admin.storage.from("card-images").createSignedUrl(imagePath, 600),
    // Rejected photos save no price check, so they count toward the same limits from their own log.
    admin.from("scan_events").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", hourAgo),
    admin.from("scan_events").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", dayAgo),
  ]);
  // Admin test lab: skip per-user limits and don't record the run as a real check.
  const lab = labReq === true && (await admin.rpc("is_admin", { _user_id: userId })).data === true;
  if (labReq && !lab) return json({ error: "Lab runs are admin-only" }, 403);
  if (allowed.error || allowed.data !== true) return json({ error: "Price Check isn't available on your account yet" }, 403);
  if (!lab && (hourCount.count ?? 0) + (hourRejects.count ?? 0) >= HOURLY_LIMIT) return json({ error: hourlyLimitMessage() }, 429);
  if (!lab && (dayCount.count ?? 0) + (dayRejects.count ?? 0) >= DAILY_LIMIT) return json({ error: dailyLimitMessage() }, 429);
  if (!signed.data?.signedUrl) return json({ error: "Image not found" }, 404);
  mark("auth_ms", t);

  // 2. What is in the photo? (Gemini Flash only; same prompt, schema and temperature 0 on both routes)
  t = performance.now();
  const ai = await geminiVisionJson(signed.data.signedUrl, SCAN_PROMPT, "gemini-3.5-flash", 2048, {
    temperature: 0,
    schema: { google: scanSchema("google"), jsonSchema: scanSchema("json_schema") },
  });
  mark("identify_ms", t);
  if (ai === null) {
    if (lastGeminiFailure === "rate_limited") return json({ error: "AI busy, try again in a moment." }, 429);
    if (lastGeminiFailure === "credits_exhausted") return json({ error: "AI credits used up. Please try again later." }, 402);
    return json({ error: "Price Check is temporarily unavailable. Please try again shortly." }, 503);
  }
  // Anything but a readable card/slab front stops here: no lookup, no live API call, no price_checks row.
  const verdict = classifyScan(ai);
  if (verdict.rejected || !verdict.card) {
    const reason = verdict.reason ?? "unreadable";
    console.log(`[price-check] rejected reason=${reason} type=${verdict.imageType}`);
    if (!lab) {
      const { error: evErr } = await admin.from("scan_events").insert({
        user_id: userId, image_type: verdict.imageType, ...verdict.quality, readable: verdict.readable, reason,
      });
      if (evErr) console.error("[price-check] scan_events insert error", evErr.message);
    }
    const message = rejectionText(reason);
    // `error` keeps screens that don't know about rejections showing the same sentence.
    return json({ rejected: true, reason, message, error: message });
  }
  // Alternates come only from the catalog, never from the model.
  const readings: Reading[] = [verdict.card as Reading];
  const best = readings[0];
  const category = GAME_CATEGORIES[normalizeGame(best.game)];
  // The chosen game is a hint, never authority to override the photo's game.
  void catInput;
  void langHint;

  t = performance.now();
  const byId = new Map<number, Candidate>();
  const stored = category ? await searchCatalogCandidates({ card_name: best.name ?? "", strictReading: best }, MAX_CANDIDATES * 4, admin).catch(() => []) : [];
  for (const c of stored) byId.set(c.product_id, {
    productId: c.product_id, name: c.product_name, set: c.console_name, number: numberOf(c.product_name),
    ladder: c.ladder, url: `https://www.pricecharting.com/game/${c.product_id}`, score: c.score, from: "catalog",
  });
  mark("catalog_ms", t);

  let source: "catalog" | "api" | "catalog+api" = "catalog";
  let liveCalls = 0;
  if (category && !matchingOptions([...byId.values()].sort((a,b) => b.score-a.score), best).selected) {
    t = performance.now();
    const q = [normalizeGame(best.game), best.name, best.collector_number ? `#${normalizeNumber(best.collector_number)}` : ""].filter(Boolean).join(" ");
    liveCalls++;
    const sports = SPORTS.has(category);
    const live = await searchProducts(sports, q).catch(() => []);
    // /api/products only accepts free-text q in the shared client. Filter its console before fetching prices.
    const eligible = live.filter(p => {
      const c = { name: String(p["product-name"] ?? ""), set: String(p["console-name"] ?? ""), number: numberOf(String(p["product-name"] ?? "")) };
      return belongsToGame(c.set, best.game) && matchLevel(c, best) !== "NONE";
    }).slice(0, MAX_CANDIDATES * 2);
    for (const p of eligible) {
      const id = Number(p.id);
      if (!Number.isFinite(id) || byId.has(id)) continue;
      let product = p;
      if (!Object.keys(normalizeLadder(p)).length) { liveCalls++; product = await fetchProductById(id, sports) ?? p; }
      const name = String(product["product-name"] ?? p["product-name"] ?? "");
      const c = { name, set: String(product["console-name"] ?? p["console-name"] ?? ""), number: numberOf(name) };
      if (matchLevel(c, best) === "NONE") continue;
      byId.set(id, { productId: id, ...c, ladder: normalizeLadder(product),
        url: `${sports ? "https://www.sportscardspro.com" : "https://www.pricecharting.com"}/game/${id}`,
        score: scoreSetName(c.set, best.set ?? "", best.set_code ?? null, best.language === "japanese"), from: "api" });
    }
    if ([...byId.values()].some(c => c.from === "api")) source = stored.length ? "catalog+api" : "api";
    mark("live_ms", t);
  }

  t = performance.now();
  const top = [...byId.values()].filter(c => matchLevel(c, best) !== "NONE")
    .sort((a,b) => b.score - a.score || a.productId - b.productId);
  const { options, selected: picked, level } = matchingOptions(top, best);
  const candidates = options.slice(0, MAX_CANDIDATES).map((c,i) => ({ ...c, rank: i+1,
    parallel: finishOf(c.name), matchLevel: matchLevel(c,best) as "EXACT" | "PARTIAL",
    japanese: /japanese/i.test(`${c.name} ${c.set ?? ""}`) }));
  const selected = picked ? candidates.find(c => c.productId === picked.productId) ?? null : null;
  const needsConfirmation = candidates.length > 0 && !selected;
  const language = normLanguage(best.language);
  const slab = best.slab && typeof best.slab === "object" ? best.slab : null;
  const rung = slabRung(slab);
  mark("rank_ms", t);

  // 5. Save
  t = performance.now();
  const latencyMs = Math.round(performance.now() - t0);
  const identification = { best, match_level: level, chosen_product_id: selected?.productId ?? null, confirmed: false, needs_confirmation: needsConfirmation, alternates: readings.slice(1), category: category ?? null, language, slab, rung, timings };
  const { data: row, error: insErr } = lab ? { data: null, error: null } : await admin.from("price_checks").insert({
    user_id: userId,
    image_path: imagePath,
    identification,
    candidates,
    selected_product_id: selected?.productId ?? null,
    selected_prices: selected?.ladder ?? null,
    source: source === "catalog" ? "catalog" : "api",
    latency_ms: latencyMs,
    pack_rip_id: packRipId ?? null,
    game: (best.game ?? "").toLowerCase().trim() || null,
  }).select("id").single();
  mark("save_ms", t);
  if (insErr) console.error("[price-check] insert error", insErr.message);
  console.log(`[price-check] total ${latencyMs}ms source=${source} candidates=${candidates.length}`);

  return json({
    priceCheckId: row?.id ?? null,
    matchLevel: level, needsConfirmation,
    ...(level === "NONE" ? { noMatch: true, message: MATCH_NONE_TEXT } : {}),
    selected,
    candidates,
    identification,
    source,
    latencyMs,
    liveCalls,
  });
});

// ---- Follow-up actions from the result page (no credits, no live API calls) ----
const ActionBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("select"), priceCheckId: z.string().uuid(), productId: z.number().int().positive() }),
  z.object({ action: z.literal("search"), query: z.string().trim().min(2).max(120), priceCheckId: z.string().uuid().optional() }),
  z.object({ action: z.literal("link"), priceCheckId: z.string().uuid(), cardId: z.string().uuid() }),
  z.object({ action: z.literal("barcode"), upc: z.string().regex(/^\d{8,14}$/) }),
]);

async function handleAction(raw: unknown, userId: string): Promise<Response> {
  const parsed = ActionBody.safeParse(raw);
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const body = parsed.data;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const allowed = await admin.rpc("can_use_price_check", { _uid: userId });
  if (!allowed.data) return json({ error: "Price Check is not available on your account yet" }, 403);

  if (body.action === "search") {
    // A contextual search never widens beyond the photographed identity.
    if (!body.priceCheckId) return json({ candidates: [] });
    const { data: check } = await admin.from("price_checks").select("identification").eq("id", body.priceCheckId).eq("user_id", userId).maybeSingle();
    if (!check) return json({ error: "Price check not found" }, 404);
    const reading = check.identification?.best as Reading;
    const found = await searchCatalogCandidates({ card_name: reading?.name ?? "", strictReading: reading }, MAX_CANDIDATES, admin);
    return json({ candidates: found.map(c => ({ productId: c.product_id, name: c.product_name, set: c.console_name,
      number: numberOf(c.product_name), ladder: {}, url: `https://www.pricecharting.com/game/${c.product_id}` })) });
  }

  if (body.action === "barcode") {
    // Sealed product by barcode: stored list only, prices and chase list never come from AI.
    const variants = [...new Set([body.upc, body.upc.replace(/^0+/, ""), body.upc.padStart(12, "0"), body.upc.padStart(13, "0")])];
    const { data: hit } = await admin.from("pricecharting_catalog").select("*").in("upc", variants).limit(1).maybeSingle();
    if (!hit) return json({ found: false });
    const name = String(hit.product_name ?? "");
    const kind = /booster box|display/i.test(name) ? "booster box" : /elite trainer/i.test(name) ? "elite trainer box" : /pack/i.test(name) ? "booster pack" : "booster box";
    const chase = await buildChaseFromCatalog(admin, hit.category, hit.console_name, kind).catch(() => null);
    const cents = Number(hit.new_price ?? hit.loose_price);
    const price = Number.isFinite(cents) && cents > 0 ? Math.round(cents) / 100 : NaN;
    return json({
      found: true,
      product: { productId: hit.id, name, set: hit.console_name, price: Number.isFinite(price) && price > 0 ? price : null, url: `https://www.pricecharting.com/game/${hit.id}` },
      chase: chase?.chase ?? [],
    });
  }

  const { data: row } = await admin.from("price_checks").select("id, candidates, identification").eq("id", body.priceCheckId).eq("user_id", userId).maybeSingle();
  if (!row) return json({ error: "Price check not found" }, 404);

  if (body.action === "link") {
    const { data: card } = await admin.from("cards").select("id").eq("id", body.cardId).eq("user_id", userId).maybeSingle();
    if (!card) return json({ error: "Card not found" }, 404);
    await admin.from("price_checks").update({ added_card_id: body.cardId }).eq("id", row.id);
    return json({ ok: true });
  }

  // deno-lint-ignore no-explicit-any
  const list = (row.candidates as any[]) ?? [];
  let candidates = list;
  if (!list.some(c => Number(c.productId) === body.productId)) {
    // A search pick: re-read it from the stored list so prices are never client-supplied.
    const { data: cat } = await admin.from("pricecharting_catalog").select("*").eq("id", body.productId).maybeSingle();
    if (!cat) return json({ error: "Product not in the stored list" }, 400);
    const read = row.identification?.best as Reading;
    const c = { name: cat.product_name, set: cat.console_name, number: numberOf(cat.product_name) };
    if (!read || matchLevel(c, read) === "NONE") return json({ error: "Product does not match the printed card" }, 400);
    if ((read.collector_number || read.number) && read.name && list.length && !samePrinting(c, list[0])) return json({ error: "Choose a finish of this printing" }, 400);
    candidates = [...list, {
      productId: body.productId, name: cat.product_name, set: cat.console_name, number: numberOf(cat.product_name),
      ladder: normalizeLadder(cat), url: `https://www.pricecharting.com/game/${body.productId}`,
    }];
  }
  const selected = candidates.find(c => Number(c.productId) === body.productId);
  if (row.identification?.best && matchLevel(selected, row.identification.best) === "NONE") return json({ error: "Product does not match the printed card" }, 400);
  const pos = list.findIndex(c => Number(c.productId) === body.productId);
  const picked_rank = pos >= 0 ? pos + 1 : 0; // 0 = picked from search, not in the list
  const { error } = await admin.from("price_checks").update({ identification: { ...row.identification, confirmed: true, needs_confirmation: false, chosen_product_id: body.productId }, picked_rank, selected_product_id: body.productId, selected_prices: selected?.ladder ?? null, candidates }).eq("id", row.id);
  if (error) return json({ error: "Could not save the choice" }, 500);
  return json({ ok: true, selected, candidates });
}
