// Browser side of the Add to Collection photo saves: shrink, upload, then record on the draft.
import { supabase } from "@/integrations/supabase/client";
import { draftPhotoPath, fitWithin, PHOTO_QUALITY, type Side } from "@/lib/collectFlow";

export type CollectDraft = {
  id: string; user_id: string; front_path: string | null; back_path: string | null; status: string;
  extracted: any; pricecharting_id: number | null; finish: string | null; card_id: string | null;
};

/** JPEG at most 2000 px on the long edge, quality about 0.85. */
export async function compressPhoto(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const out: Blob | null = await new Promise(res => canvas.toBlob(res, "image/jpeg", PHOTO_QUALITY));
  if (!out) throw new Error("Could not prepare the photo");
  return out;
}

/** Starts the draft record for one card (with the card handed over from Price Check, if any). */
export async function createDraft(start: { pricecharting_id: number | null; finish: string | null }): Promise<CollectDraft> {
  const { data, error } = await supabase.from("collection_drafts").insert(start).select("*").single();
  if (error || !data) throw error ?? new Error("Could not start the draft");
  return data as CollectDraft;
}

/** Uploads one side and records it on the draft. Throws on any failure; nothing is swallowed. */
export async function saveDraftPhoto(userId: string, d: CollectDraft, side: Side, photo: Blob): Promise<CollectDraft> {
  const small = await compressPhoto(photo);
  const path = draftPhotoPath(userId, d.id, side);
  const up = await supabase.storage.from("card-images").upload(path, small, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw up.error;
  const { data: saved, error } = await supabase.from("collection_drafts")
    .update(side === "front" ? { front_path: path } : { back_path: path }).eq("id", d.id).select("*").single();
  if (error || !saved) throw error ?? new Error("Could not record the photo");
  return saved as CollectDraft;
}

/** Removes a draft and its photos ("Start over"). */
export async function discardDraft(d: CollectDraft): Promise<void> {
  const paths = [d.front_path, d.back_path].filter(Boolean) as string[];
  if (paths.length) {
    const { error } = await supabase.storage.from("card-images").remove(paths);
    if (error) throw error;
  }
  const { error } = await supabase.from("collection_drafts").delete().eq("id", d.id);
  if (error) throw error;
}
