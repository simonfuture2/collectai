// Background enrichment: runs the shared analysis engine and persists results.
// Invoked server-to-server from identify-card (or from CardDetail "Retry analysis").
// Updates the cards row in place and inserts price_history.
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runAnalysis } from "../_shared/analysisEngine.ts";
import { runSealedEnrichment } from "./sealedFlow.ts";
import { buildPriceHistoryRows } from "../_shared/marketData.ts";
import { computePriceTrend } from "../_shared/priceTrend.ts";
import { buildRecommendation } from "../_shared/recommendation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Hard timeout wrapper.
async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);
}

async function callGeminiVision(
  model: string,
  systemPrompt: string,
  userText: string,
  images: { label: string; url: string }[],
  LOVABLE_API_KEY: string,
  timeoutMs: number,
  maxTokens: number,
  jsonMode = false,
): Promise<string | null> {
  try {
    const body: any = {
      model,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userText },
            ...images.map((img) => ({
              type: "image_url" as const,
              image_url: { url: img.url },
            })),
          ],
        },
      ],
    };
    if (jsonMode) body.response_format = { type: "json_object" };
    const response = await withTimeout(
      fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      timeoutMs,
      `gemini-${model}`,
    );
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(`[enrich-card] gemini ${model} failed:`, response.status, errText.slice(0, 200));
      return null;
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error(`[enrich-card] gemini ${model} error:`, err);
    return null;
  }
}

function extractJsonObject(text: string): any {
  let jsonStr = text.trim()
    .replace(/^```(?:json|JSON)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim();
  const first = jsonStr.indexOf("{");
  const last = jsonStr.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) jsonStr = jsonStr.slice(first, last + 1);
  jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(jsonStr);
}

type IdentifyResult = {
  card_name: string;
  card_number?: string;
  card_set?: string;
  card_year?: string;
  variant?: string;
  rarity?: string;
  category?: string;
};

// Light-weight identification used only as a fast pre-pass so the detail page
// can show the card name immediately. The shared engine re-identifies as part
// of its pipeline.
async function quickIdentify(
  images: { label: string; url: string }[],
  LOVABLE_API_KEY: string,
): Promise<IdentifyResult | null> {
  const systemPrompt = `You are an expert trading card identifier. Read text on the card and return JSON:
{"card_name":"string","card_number":"string","card_set":"string","card_year":"string","variant":"string","rarity":"string","category":"Trading Card | Sports Card | Coin | Comic"}
Respond with ONE valid JSON object only.`;
  const userText = "Identify this collectible. Return JSON only.";
  const imgs = images.slice(0, 2);
  let text = await callGeminiVision("google/gemini-3.5-flash", systemPrompt, userText, imgs, LOVABLE_API_KEY, 20_000, 1024, true);
  if (!text) {
    text = await callGeminiVision("google/gemini-3-flash", systemPrompt, userText, imgs, LOVABLE_API_KEY, 12_000, 1024, true);
  }
  if (!text) return null;
  try {
    const parsed = extractJsonObject(text) as IdentifyResult;
    if (!parsed?.card_name) return null;
    return parsed;
  } catch (err) {
    console.error("[enrich-card] quick identify parse error:", err);
    return null;
  }
}

async function runEnrichment(params: {
  cardId: string;
  userId: string;
  images: { label: string; url: string }[];
  category?: string;
  fastScan: boolean;
  knownGrade?: { company: string; numeric: number; label?: string; cert_number?: string | null };
  supabaseAdmin: ReturnType<typeof createClient>;
  identityHint?: Record<string, unknown>;
  skipPreGrade?: boolean;
}) {
  const { cardId, userId, images, category, fastScan, knownGrade, skipPreGrade, supabaseAdmin } = params;

  console.log(`[enrich-card] start card=${cardId} fastScan=${fastScan} knownGrade=${knownGrade ? `${knownGrade.company} ${knownGrade.numeric}` : "no"}`);

  const looksUnknown = (n: unknown) =>
    !n || /^unknown\b/i.test(String(n).trim());

  // Load current row so we can (a) prefer paired-raw identity when the graded
  // card was saved as "Unknown", and (b) avoid clobbering good values on retry.
  const { data: currentCard } = await supabaseAdmin
    .from("cards")
    .select("id, card_name, card_set, card_year, edition, rarity, estimated_value_low, estimated_value_high, ai_analysis, paired_raw_card_id")
    .eq("id", cardId)
    .single();

  // If this card is paired to a raw scan (typically after slab scan), pull the
  // raw card's identity so the engine can ID off the front-of-card image we
  // already have — not the back of the slab.
  let identityHint: any = params.identityHint;
  let pairedImageUrl: string | null = null;
  if ((currentCard as any)?.paired_raw_card_id) {
    const { data: raw } = await supabaseAdmin
      .from("cards")
      .select("card_name, card_set, card_year, edition, rarity, image_url")
      .eq("id", (currentCard as any).paired_raw_card_id)
      .maybeSingle();
    if (raw?.card_name && !looksUnknown(raw.card_name)) {
      identityHint = {
        card_name: raw.card_name,
        card_set: raw.card_set,
        card_year: raw.card_year,
        variant: raw.edition,
        rarity: raw.rarity,
      };
      pairedImageUrl = (raw as any).image_url ?? null;
    }
  }

  // If the paired raw has a real card image, add it to the input images so the
  // engine has a front-of-card view even when we only got slab-back photos.
  let engineImages = images;
  if (pairedImageUrl) {
    try {
      const url = pairedImageUrl.startsWith("http")
        ? pairedImageUrl
        : (await supabaseAdmin.storage.from("card-images").createSignedUrl(pairedImageUrl, 3600)).data?.signedUrl;
      if (url) {
        engineImages = [{ label: "paired-raw-front", url }, ...images];
      }
    } catch (err) {
      console.warn("[enrich-card] paired image resolve failed:", (err as Error)?.message);
    }
  }

  // Stage: pricing — engine handles identification + market + Claude + verification.
  await supabaseAdmin.from("cards").update({ analysis_status: "pricing" }).eq("id", cardId);

  const { analysis, identification, marketData: aggregated } = await runAnalysis({
    images: engineImages,
    category,
    fastScan,
    knownGrade,
    identityHint,
    skipPreGrade,
  });

  if (!identification?.card_name) {
    throw new Error("Could not identify the card. Please try a clearer image.");
  }

  // When re-enriching a confirmed-graded card, preserve the slab-scan snapshot
  // fields on ai_analysis so the AI vs Reality card and confirmed-grade badge
  // survive the refresh.
  const prevAnalysis = (currentCard?.ai_analysis as any) || {};
  if (knownGrade) {
    if (prevAnalysis.preGradePrediction) analysis.preGradePrediction = prevAnalysis.preGradePrediction;
    if (prevAnalysis.gradeAccuracy) analysis.gradeAccuracy = prevAnalysis.gradeAccuracy;
    if (prevAnalysis.confirmedGrade) analysis.confirmedGrade = prevAnalysis.confirmedGrade;
  }

  // Never overwrite a known identity with "Unknown …". If the engine came back
  // with a placeholder name but we already had something real, keep it.
  const newName = identification.card_name || (analysis as any).cardName || null;
  const existingName = (currentCard as any)?.card_name ?? null;
  const keepExistingIdentity = looksUnknown(newName) && !looksUnknown(existingName);

  // Guard: for a confirmed graded card, don't let a tiny AI-only fallback range
  // overwrite an already-persisted graded value. If the previous scan produced a
  // meaningful estimate and the new one collapses to the ~$0-20 fallback, keep
  // the previous range and surface a soft warning instead.
  const newLow = Number((analysis as any).estimatedValueLow ?? 0) || 0;
  const newHigh = Number((analysis as any).estimatedValueHigh ?? 0) || 0;
  const prevLow = Number((currentCard as any)?.estimated_value_low ?? 0) || 0;
  const prevHigh = Number((currentCard as any)?.estimated_value_high ?? 0) || 0;
  // Graded anchor from this run's analysis (grader-tier value / eBay graded avg).
  const gradedAnchor = (() => {
    if (!knownGrade?.company) return 0;
    const tier = ((analysis as any).gradedValueEstimates || {})[String(knownGrade.company).toLowerCase()] || {};
    const atGrade = Number(tier?.valueAtGrade);
    const ebayAvg = Number((analysis as any).ebayRecentSales?.averagePrice);
    if (Number.isFinite(atGrade) && atGrade > 0) return atGrade;
    if (Number.isFinite(ebayAvg) && ebayAvg > 0) return ebayAvg;
    return 0;
  })();
  const newMid = (newLow + newHigh) / 2;
  const gradedFallbackCollapse =
    !!knownGrade &&
    newHigh > 0 &&
    ((newHigh < 20 && prevHigh >= 50) ||
      (gradedAnchor > 0 && newMid > 0 && newMid < gradedAnchor * 0.4));
  if (gradedFallbackCollapse) {
    console.log(`[enrich-card] guarding graded value: new $${newLow}-$${newHigh} vs anchor $${gradedAnchor} / prev $${prevLow}-$${prevHigh}`);
    const anchorLow = gradedAnchor > 0 ? Math.round(gradedAnchor * 0.85 * 100) / 100 : prevLow;
    const anchorHigh = gradedAnchor > 0 ? Math.round(gradedAnchor * 1.15 * 100) / 100 : prevHigh;
    (analysis as any).estimatedValueLow = anchorLow;
    (analysis as any).estimatedValueHigh = anchorHigh;
    (analysis as any).valuationSource = "graded_anchor";
    (analysis as any).softWarning =
      gradedAnchor > 0
        ? `Value anchored to graded comps for ${knownGrade!.company} ${knownGrade!.label ?? knownGrade!.numeric} — the general comp lookup returned unrelated listings.`
        : "Kept prior graded value — new comp lookup returned insufficient graded sales.";
  }

  // Persist card row
  const persistFields: Record<string, unknown> = {
    category: analysis.category || "Trading Card",
    card_name: keepExistingIdentity ? existingName : newName,
    card_set: keepExistingIdentity
      ? ((currentCard as any)?.card_set ?? null)
      : (identification.card_set || (analysis as any).cardSet || null),
    card_year: keepExistingIdentity
      ? ((currentCard as any)?.card_year ?? null)
      : (identification.card_year || (analysis as any).cardYear || null),
    edition: keepExistingIdentity
      ? ((currentCard as any)?.edition ?? null)
      : (analysis.edition || identification.variant || null),
    rarity: keepExistingIdentity
      ? ((currentCard as any)?.rarity ?? null)
      : (analysis.rarity || identification.rarity || null),
    special_features: analysis.specialFeatures || [],
    estimated_value_low: (analysis as any).estimatedValueLow ?? null,
    estimated_value_high: (analysis as any).estimatedValueHigh ?? null,
    ebay_recent_sales: analysis.ebayRecentSales || null,
    tcgplayer_price: analysis.tcgplayerPrice || null,
    psa_population_data: analysis.psaPopulation || null,
    ...((analysis as any).valuationSource === "pricecharting" && (analysis as any).pcLadder
      ? { pricecharting_id: (analysis as any).pricechartingId ?? null, pc_prices: (analysis as any).pcLadder, pc_synced_at: new Date().toISOString() }
      : {}),
    ai_analysis: analysis,
    last_scanned_at: new Date().toISOString(),
    analysis_status: "complete",
    analysis_error: null,
    analysis_completed_at: new Date().toISOString(),
  };
  // Preserve the authoritative slab grade — never let a re-enrichment
  // overwrite condition_grade or grading fields when we already trust the slab.
  if (!knownGrade) {
    persistFields.condition_grade = analysis.conditionGrade || null;
  }

  const { error: updateError } = await supabaseAdmin
    .from("cards")
    .update(persistFields)
    .eq("id", cardId);

  if (updateError) throw updateError;


  // Price history
  const priceRows = buildPriceHistoryRows(aggregated, cardId, userId);
  if (priceRows.length > 0) {
    await supabaseAdmin.from("price_history").insert(priceRows);
  }

  // Trend + recommendation (mirror analyze-card)
  try {
    const trend = await computePriceTrend(supabaseAdmin, cardId);
    analysis.priceTrend = trend;
    console.log(
      `[priceTrend] ${trend.status} dir=${trend.direction ?? "-"} 30d=${trend.change30dPct ?? "-"}% 90d=${trend.change90dPct ?? "-"}% n=${trend.sampleSize} src=${trend.source}`,
    );
  } catch (err) {
    console.error("[priceTrend] failed:", (err as Error)?.message);
  }

  try {
    const rec = buildRecommendation({
      trend: analysis.priceTrend ?? null,
      gradingEdge: analysis.gradingEdge ?? null,
      confidenceBand: analysis.confidenceBand ?? null,
    });
    analysis.recommendation = rec;
    console.log(`[recommendation] ${rec.action} — ${rec.rationale}`);
  } catch (err) {
    console.error("[recommendation] failed:", (err as Error)?.message);
  }

  try {
    await supabaseAdmin.from("cards").update({ ai_analysis: analysis }).eq("id", cardId);
  } catch (err) {
    console.error("[persist analysis] failed:", (err as Error)?.message);
  }

  console.log(`[enrich-card] complete card=${cardId}`);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Auth: only accept calls from our own backend using the service role key.
  const authHeader = req.headers.get("Authorization") || "";
  if (authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey);

  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { cardId, images, category, fastScan, knownGrade } = body || {};
  // PriceCharting match from a price-only upgrade: used as the identity fallback.
  const hint = body?.identityHint && typeof body.identityHint === "object" ? body.identityHint : undefined;
  const pricechartingId = Number.isFinite(Number(body?.pricechartingId)) ? Number(body.pricechartingId) : null;
  let identification: IdentifyResult | undefined = body?.identification;

  if (!cardId || !Array.isArray(images) || images.length === 0) {
    return new Response(JSON.stringify({ error: "cardId and images required" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Validate card exists
  const { data: card, error: cardErr } = await supabaseAdmin
    .from("cards")
    .select("id, user_id, item_type, upc")
    .eq("id", cardId)
    .single();
  if (cardErr || !card) {
    return new Response(JSON.stringify({ error: "Card not found" }), {
      status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const work = (async () => {
    try {
      if ((card as any).item_type === "sealed") {
        await runSealedEnrichment({ cardId, imageUrl: images[0].url, upc: (card as any).upc ?? null, db: supabaseAdmin });
        return;
      }
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

      let resolvedCategory = category;

      // Early identification only when the caller didn't pre-identify — populates
      // the detail page name while the shared engine runs (it re-identifies).
      if (!identification?.card_name) {
        await supabaseAdmin.from("cards").update({
          analysis_status: "identifying",
          analysis_started_at: new Date().toISOString(),
          analysis_error: null,
        }).eq("id", cardId);

        const idResult = await quickIdentify(images, LOVABLE_API_KEY);
        if (idResult?.card_name) {
          identification = idResult;
          if (idResult.category) resolvedCategory = idResult.category;
          await supabaseAdmin.from("cards").update({
            card_name: idResult.card_name,
            card_set: idResult.card_set || null,
            card_year: idResult.card_year || null,
            rarity: idResult.rarity || null,
            category: resolvedCategory || "Trading Card",
            analysis_status: "pricing",
          }).eq("id", cardId);
        }
      } else {
        await supabaseAdmin.from("cards").update({
          analysis_status: "pricing",
          analysis_started_at: new Date().toISOString(),
          analysis_error: null,
        }).eq("id", cardId);
      }

      await runEnrichment({
        cardId,
        userId: card.user_id as string,
        images,
        category: resolvedCategory,
        fastScan: fastScan === true,
        knownGrade: knownGrade || undefined,
        skipPreGrade: body?.skipPreGrade === true && !!knownGrade,
        supabaseAdmin,
        identityHint: hint ? {
          card_name: hint.name ?? null, card_number: hint.number ?? null,
          card_set: hint.set ?? null, variant: hint.variant ?? null, pricecharting_id: pricechartingId,
        } : undefined,
      });
      // A price-only card becomes a full card only once enrichment completes.
      await supabaseAdmin.from("cards").update({ analysis_depth: "full" })
        .eq("id", cardId).eq("analysis_depth", "price_only").eq("analysis_status", "complete");
    } catch (err: any) {
      console.error("[enrich-card] failed:", err);
      await supabaseAdmin.from("cards").update({
        analysis_status: "failed",
        analysis_error: String(err?.message || err).slice(0, 500),
        analysis_completed_at: new Date().toISOString(),
      }).eq("id", cardId);
    }
  })();

  // @ts-ignore - EdgeRuntime is available in Deno Deploy
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
    // @ts-ignore
    EdgeRuntime.waitUntil(work);
  } else {
    work.catch(() => {});
  }

  return new Response(JSON.stringify({ status: "started", cardId }), {
    status: 202,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
