// Add to Collection: checks the saved front + back photos of one draft and identifies the card
// from the front with the same printed-text rules as Price Check. Never deducts credits, never writes cards.
// deno-lint-ignore-file no-explicit-any
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { geminiVisionJson, lastGeminiFailure } from "../_shared/gemini.ts";
import { readCrop, SCAN_MODEL } from "../_shared/scanRejection.ts";
import { lookupScannedCard } from "../_shared/cardLookup.ts";
import { checkSlab } from "../_shared/slabChecks.ts";
import { certLookupUrl, cleanCert, DUPLICATE_SLAB_TEXT, slabFinishLabel, type SlabRead } from "../_shared/slabLabel.ts";
import { rungForGrade } from "../_shared/pcValuation.ts";
import { finishOf, MATCH_NONE_TEXT } from "../_shared/cardMatching.ts";
import {
  COLLECT_BACK_PROMPT, COLLECT_FRONT_PROMPT, collectSchema, expectedChoice, MISMATCH_TEXT, verifyPair,
  type CollectOption, type CollectResult,
} from "../_shared/collectVerify.ts";

const Body = z.object({
  draftId: z.string().uuid(),
  action: z.enum(["verify", "confirm", "prepare", "cert"]).default("verify"),
  /** Typed by the user when a digit on the label could not be read. */
  cert: z.string().trim().regex(/^[A-Za-z0-9 -]{4,20}$/).optional(),
  side: z.enum(["front", "back"]).optional(),
  productId: z.number().int().positive().optional(),
});
/** What the result screen needs to know about a slab. */
const slabInfo = (slab: SlabRead) => {
  const rung = slab.grade ? rungForGrade(slab.company, slab.grade, slab.special) : null;
  return { ...slab, verify_url: certLookupUrl(slab.company, slab.cert_number), rung: rung && rung !== "ungraded" ? rung : null };
};

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: claims, error: authErr } = await userClient.auth.getClaims(auth.slice(7));
    if (authErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub as string;

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { draftId, action, productId, side, cert } = parsed.data;

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: draft } = await admin.from("collection_drafts").select("*").eq("id", draftId).eq("user_id", userId).maybeSingle();
    if (!draft) return json({ error: "Draft not found" }, 404);
    if (draft.status === "added") return json({ error: "This card was already added", cardId: draft.card_id }, 409);

    if (action === "confirm") {
      const result = draft.extracted as CollectResult;
      const pick = (result?.options ?? []).find(o => Number(o.productId) === productId);
      if (!result?.ok || !pick) return json({ error: "Choose one of the cards shown for this photo" }, 400);
      // A slab's finish comes from its label, even when the list leaves that entry unmarked.
      const finish = result.slab ? slabFinishLabel(pick.finish, result.slab) : pick.finish;
      const next: CollectResult = { ...result, needsConfirmation: false, mismatch: false, selectedId: pick.productId,
        options: result.options.map(o => (o.productId === pick.productId ? { ...o, finish } : o)) };
      const { error } = await admin.from("collection_drafts")
        .update({ extracted: next, pricecharting_id: pick.productId, finish }).eq("id", draftId);
      if (error) throw error;
      return json(next);
    }

    if (action === "cert") {
      // The user typed the cert number the photo read could not make out.
      const result = draft.extracted as CollectResult;
      const typed = cleanCert(cert);
      if (!result?.ok || !result.slab) return json({ error: "This card isn't a graded slab" }, 400);
      if (!typed) return json({ error: "Type the cert number from the label" }, 400);
      const checked = await checkSlab(admin, userId, { ...result.slab, cert_number: typed, cert_partial: "" }, "verify-collect-photos");
      const next: CollectResult = { ...result, slab: slabInfo(checked.slab), duplicateCardId: checked.duplicateCardId,
        message: checked.duplicateCardId ? DUPLICATE_SLAB_TEXT : result.mismatch ? result.message : null };
      const { error } = await admin.from("collection_drafts").update({ extracted: next }).eq("id", draftId);
      if (error) throw error;
      return json(next);
    }

    const folder = `${userId}/collect-${draftId}/`;
    const schema = { google: collectSchema("google"), jsonSchema: collectSchema("json_schema") };

    if (action === "prepare") {
      // Before the user approves a photo: where the card is and which way up it goes. Writes nothing.
      if (!side) return json({ error: { side: ["Required"] } }, 400);
      const original = await admin.storage.from("card-images").createSignedUrl(`${folder}${side}_original.jpg`, 600);
      if (!original.data?.signedUrl) return json({ error: "Photo not found. Take it again." }, 404);
      const read = await geminiVisionJson(original.data.signedUrl, side === "front" ? COLLECT_FRONT_PROMPT : COLLECT_BACK_PROMPT,
        SCAN_MODEL, side === "front" ? 2048 : 1024, { temperature: 0, schema });
      if (read === null) {
        console.error(`[verify-collect-photos] prepare failed side=${side} why=${lastGeminiFailure}`);
        if (lastGeminiFailure === "rate_limited") return json({ error: "We're busy right now. Try again in a moment." }, 429);
        if (lastGeminiFailure === "credits_exhausted") return json({ error: "Photo checks are paused right now. Please try again later." }, 402);
        return json({ error: "We couldn't get your photo ready. Please try again." }, 503);
      }
      const crop = readCrop(read);
      const r = Array.isArray(read) ? read[0] : read;
      const isSlab = ["slab_front", "slab_back"].includes(String(r?.image_type ?? "")) || r?.holder === "slab";
      return json({ box_2d: crop.box, rotation_needed: crop.rotation, is_slab: isSlab });
    }

    if (draft.front_path !== `${folder}front.jpg` || draft.back_path !== `${folder}back.jpg`) {
      return json({ error: "Save the front and back photos first" }, 400);
    }
    const [front, back] = await Promise.all([
      admin.storage.from("card-images").createSignedUrl(draft.front_path, 600),
      admin.storage.from("card-images").createSignedUrl(draft.back_path, 600),
    ]);
    if (!front.data?.signedUrl || !back.data?.signedUrl) return json({ error: "Photos not found. Take them again." }, 404);

    await admin.from("collection_drafts").update({ status: "verifying" }).eq("id", draftId);
    const [frontRead, backRead] = await Promise.all([
      geminiVisionJson(front.data.signedUrl, COLLECT_FRONT_PROMPT, SCAN_MODEL, 2048, { temperature: 0, schema }),
      geminiVisionJson(back.data.signedUrl, COLLECT_BACK_PROMPT, SCAN_MODEL, 1024, { temperature: 0, schema }),
    ]);
    if (frontRead === null || backRead === null) {
      await admin.from("collection_drafts").update({ status: "in_progress" }).eq("id", draftId);
      console.error(`[verify-collect-photos] read failed front=${frontRead !== null} back=${backRead !== null} why=${lastGeminiFailure}`);
      if (lastGeminiFailure === "rate_limited") return json({ error: "We're busy right now. Try again in a moment." }, 429);
      if (lastGeminiFailure === "credits_exhausted") return json({ error: "Photo checks are paused right now. Please try again later." }, 402);
      return json({ error: "We couldn't check your photos. Please try again." }, 503);
    }

    const verdict = verifyPair(frontRead, backRead);
    let result: CollectResult = {
      ok: verdict.ok, retake: verdict.retake, message: verdict.message, warnings: verdict.warnings,
      level: null, needsConfirmation: false, mismatch: false, printed: verdict.card, options: [], selectedId: null,
    };
    let pricechartingId: number | null = draft.pricecharting_id ?? null;
    let finish: string | null = draft.finish ?? null;

    if (verdict.ok && verdict.card) {
      // A slab: PSA's own record (when a token is set) wins over the label read, then the label decides the card.
      const slabRead = (verdict.card.slab ?? null) as SlabRead | null;
      const checked = slabRead ? await checkSlab(admin, userId, slabRead, "verify-collect-photos") : null;
      const found = await lookupScannedCard({ ...verdict.card, slab: checked?.slab ?? null } as any, admin);
      const options: CollectOption[] = found.candidates.map(c => ({
        productId: c.productId, name: c.name, set: c.set, number: c.number, ladder: c.ladder as Record<string, number>,
        finish: checked && c.productId === found.selected?.productId ? slabFinishLabel(finishOf(c.name), checked.slab) : finishOf(c.name),
      }));
      if (checked) {
        result = { ...result, printed: { ...verdict.card, ...found.reading, slab: checked.slab } as any, slab: slabInfo(checked.slab), duplicateCardId: checked.duplicateCardId };
      }
      if (found.level === "NONE" || !options.length) {
        result = { ...result, ok: false, retake: "front", message: MATCH_NONE_TEXT, level: "NONE" };
      } else {
        const expected = expectedChoice(options, draft.pricecharting_id);
        const photoPick = found.selected?.productId ?? null;
        if (expected === "match") {
          const o = options.find(x => x.productId === Number(draft.pricecharting_id))!;
          result = { ...result, level: found.level, options, selectedId: o.productId };
          pricechartingId = o.productId; finish = o.finish;
        } else if (expected === "mismatch") {
          result = { ...result, level: found.level, options, selectedId: photoPick, mismatch: true, message: MISMATCH_TEXT, needsConfirmation: !photoPick };
        } else {
          result = { ...result, level: found.level, options, selectedId: photoPick, needsConfirmation: !photoPick };
          pricechartingId = photoPick;
          finish = photoPick ? options.find(x => x.productId === photoPick)?.finish ?? null : null;
        }
      }
    }

    if (result.ok && result.duplicateCardId) result = { ...result, message: DUPLICATE_SLAB_TEXT };
    const { error: upErr } = await admin.from("collection_drafts").update({
      status: result.ok ? "in_progress" : "failed", extracted: result, pricecharting_id: pricechartingId, finish,
    }).eq("id", draftId);
    if (upErr) throw upErr;
    console.log(`[verify-collect-photos] draft=${draftId} ok=${result.ok} retake=${result.retake ?? "-"} level=${result.level ?? "-"} mismatch=${result.mismatch}`);
    return json(result);
  } catch (e) {
    console.error("[verify-collect-photos]", e);
    return json({ error: "We couldn't check your photos. Please try again." }, 500);
  }
});
