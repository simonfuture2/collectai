// Add to Collection: turns a checked draft (front + back saved, card chosen) into a card. Never deducts credits;
// the app starts full analysis afterwards through reanalyze-card.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { priceOnlyCardRow } from "../_shared/priceOnlyCard.ts";
import { readyToAdd, type CollectResult } from "../_shared/collectVerify.ts";
import { findOwnedSlab } from "../_shared/slabChecks.ts";
import { DUPLICATE_SLAB_TEXT } from "../_shared/slabLabel.ts";
import { slabCardFields } from "../_shared/priceOnlyCard.ts";

const Body = z.object({ draftId: z.string().uuid() });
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
    const { draftId } = parsed.data;

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: draft } = await admin.from("collection_drafts").select("*").eq("id", draftId).eq("user_id", userId).maybeSingle();
    if (!draft) return json({ error: "Draft not found" }, 404);
    if (draft.status === "added" && draft.card_id) return json({ cardId: draft.card_id, duplicate: true });

    const folder = `${userId}/collect-${draftId}/`;
    if (draft.front_path !== `${folder}front.jpg` || draft.back_path !== `${folder}back.jpg`) {
      return json({ error: "Save the front and back photos first", needsBack: !draft.back_path }, 400);
    }
    const result = draft.extracted as CollectResult;
    // The same company + cert number is one physical slab: never add it twice.
    const owned = result?.slab ? await findOwnedSlab(admin, userId, result.slab) : null;
    if (owned) return json({ error: DUPLICATE_SLAB_TEXT, alreadyInCollection: true, cardId: owned }, 409);
    if (!readyToAdd(result, draft.pricecharting_id)) return json({ error: "Check your photos and choose your card first" }, 400);
    const pick = result.options.find(o => Number(o.productId) === Number(draft.pricecharting_id))!;
    const printed = result.printed ?? { name: "" };

    const row: Record<string, unknown> = priceOnlyCardRow(userId, draft.front_path, pick,
      { name: printed.name, set: printed.set, number: printed.collector_number ?? printed.number, variant: printed.variant },
      new Date().toISOString(), "collection");
    row.back_image_url = draft.back_path;
    if (!row.variant && pick.finish && pick.finish !== "Normal") row.variant = pick.finish;
    if (result.slab) Object.assign(row, slabCardFields(result.slab, pick.ladder, row.ai_analysis as Record<string, unknown>, new Date().toISOString()));
    if (result.slab?.label_year && !row.card_year) row.card_year = result.slab.label_year;

    // Claim the draft first so two taps can never create two cards.
    const { data: claimed } = await admin.from("collection_drafts").update({ status: "added" })
      .eq("id", draftId).neq("status", "added").select("id").maybeSingle();
    if (!claimed) {
      const { data: again } = await admin.from("collection_drafts").select("card_id").eq("id", draftId).maybeSingle();
      return again?.card_id ? json({ cardId: again.card_id, duplicate: true }) : json({ error: "This card is already being added" }, 409);
    }
    const { data: card, error } = await admin.from("cards").insert(row).select("id").single();
    if (error || !card) {
      await admin.from("collection_drafts").update({ status: "in_progress" }).eq("id", draftId);
      throw error ?? new Error("insert failed");
    }
    await admin.from("collection_drafts").update({ card_id: card.id }).eq("id", draftId);
    return json({ cardId: card.id, duplicate: false });
  } catch (e) {
    console.error("[collect-add]", e);
    return json({ error: "Could not add the card. Please try again." }, 500);
  }
});
