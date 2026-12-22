// Browser side of the Add to Collection photo saves: shrink, upload, then record on the draft.
import { supabase } from "@/integrations/supabase/client";
import { draftPhotoPath, originalPhotoPath, type Side } from "@/lib/collectFlow";

export type CollectDraft = {
  id: string; user_id: string; front_path: string | null; back_path: string | null; status: string;
  extracted: any; pricecharting_id: number | null; finish: string | null; card_id: string | null;
};

/** Starts the draft record for one card (with the card handed over from Price Check, if any). */
export async function createDraft(start: { pricecharting_id: number | null; finish: string | null }): Promise<CollectDraft> {
  const { data, error } = await supabase.from("collection_drafts").insert(start).select("*").single();
  if (error || !data) throw error ?? new Error("Could not start the draft");
  return data as CollectDraft;
}

/**
 * Keeps the untouched photo, then asks where the card is in it and which way up it goes.
 * Throws with a sentence the screen can show; nothing is swallowed.
 */
export async function readDraftPhoto(userId: string, d: CollectDraft, side: Side, original: Blob): Promise<{ box_2d: unknown; rotation_needed: number; is_slab: boolean }> {
  const up = await supabase.storage.from("card-images")
    .upload(originalPhotoPath(userId, d.id, side), original, { contentType: original.type || "image/jpeg", upsert: true });
  if (up.error) throw new Error("Couldn't save your photo. Check your connection and try again.");
  const { data, error } = await supabase.functions.invoke("verify-collect-photos", { body: { draftId: d.id, action: "prepare", side } });
  if (error || data?.error) {
    let message = typeof data?.error === "string" ? data.error : "We couldn't get your photo ready. Please try again.";
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx) { try { const body = await ctx.clone().json(); if (typeof body?.error === "string") message = body.error; } catch { /* not JSON */ } }
    throw new Error(message);
  }
  return { box_2d: data?.box_2d ?? null, rotation_needed: Number(data?.rotation_needed) || 0, is_slab: data?.is_slab === true };
}

/** Uploads one side (the cropped, upright photo the user approved) and records it on the draft. Throws on any failure; nothing is swallowed. */
export async function saveDraftPhoto(userId: string, d: CollectDraft, side: Side, photo: Blob): Promise<CollectDraft> {
  const path = draftPhotoPath(userId, d.id, side);
  const up = await supabase.storage.from("card-images").upload(path, photo, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw up.error;
  const { data: saved, error } = await supabase.from("collection_drafts")
    .update(side === "front" ? { front_path: path } : { back_path: path }).eq("id", d.id).select("*").single();
  if (error || !saved) throw error ?? new Error("Could not record the photo");
  return saved as CollectDraft;
}

/** Removes a draft and its photos ("Start over"). */
export async function discardDraft(d: CollectDraft): Promise<void> {
  const kept = [d.front_path, d.back_path].filter(Boolean) as string[];
  // The untouched copies go too (a missing one is simply skipped by storage).
  const paths = [...kept, ...(["front", "back"] as Side[]).map(s => originalPhotoPath(d.user_id, d.id, s))];
  const gone = await supabase.storage.from("card-images").remove(paths);
  if (gone.error) throw gone.error;
  const { error } = await supabase.from("collection_drafts").delete().eq("id", d.id);
  if (error) throw error;
}
