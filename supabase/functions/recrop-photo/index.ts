// Admin-only, one-off tool: re-crops photos saved before scans were cropped and turned upright.
// The cropping runs in the admin's browser (same steps as a new scan); this function finds the photos,
// keeps an untouched copy first, reads where the card is, and writes the result back.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { geminiVisionJson, lastGeminiFailure } from "../_shared/gemini.ts";
import { readCrop, SCAN_MODEL } from "../_shared/scanRejection.ts";
import { COLLECT_BACK_PROMPT, COLLECT_FRONT_PROMPT, collectSchema } from "../_shared/collectVerify.ts";
import { isRecropPath, originalOf, uniqueTargets, type Target } from "./rules.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), search: z.string().trim().max(80).optional() }),
  z.object({ action: z.literal("open"), path: z.string().max(200), side: z.enum(["front", "back"]) }),
  z.object({ action: z.literal("save"), path: z.string().max(200), image: z.string().min(100).max(8_000_000) }),
]);
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const BUCKET = "card-images";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: claims, error: authErr } = await userClient.auth.getClaims(auth.slice(7));
    if (authErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const isAdmin = (await admin.rpc("is_admin", { _user_id: claims.claims.sub as string })).data === true;
    if (!isAdmin) return json({ error: "Admins only" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    if (body.action === "list") {
      const q = body.search?.toLowerCase() ?? "";
      const targets: Target[] = [];
      for (let from = 0; ;) {
        let query = admin.from("cards").select("id, card_name, image_url, back_image_url")
          .or("image_url.like.%/collect-%,image_url.like.%/live-%").order("id").range(from, from + 999);
        if (q) query = query.ilike("card_name", `%${q.replace(/[%_,()]/g, " ")}%`);
        const { data, error } = await query;
        if (error) throw error;
        for (const c of data ?? []) {
          const label = c.card_name || "Card";
          targets.push({ path: c.image_url, side: "front", label });
          if (c.back_image_url) targets.push({ path: c.back_image_url, side: "back", label: `${label} (back)` });
        }
        if (!data?.length) break;
        from += data.length;
      }
      for (let from = 0; ;) {
        const { data, error } = await admin.from("price_checks").select("id, image_path, identification")
          .like("image_path", "%/live-%").order("id").range(from, from + 999);
        if (error) throw error;
        for (const p of data ?? []) {
          const name = String(p.identification?.best?.name ?? "");
          if (q && !name.toLowerCase().includes(q)) continue;
          targets.push({ path: p.image_path, side: "front", label: `${name || "Unnamed"} (price check)` });
        }
        if (!data?.length) break;
        from += data.length;
      }
      return json({ targets: uniqueTargets(targets) });
    }

    // Both remaining actions work on one photo that a card or price check really points at.
    if (!isRecropPath(body.path)) return json({ error: "Not a scan photo" }, 400);
    const [card, back, check] = await Promise.all([
      admin.from("cards").select("id", { count: "exact", head: true }).eq("image_url", body.path),
      admin.from("cards").select("id", { count: "exact", head: true }).eq("back_image_url", body.path),
      admin.from("price_checks").select("id", { count: "exact", head: true }).eq("image_path", body.path),
    ]);
    if (!((card.count ?? 0) + (back.count ?? 0) + (check.count ?? 0))) return json({ error: "No card uses this photo" }, 404);
    const original = originalOf(body.path);
    const store = admin.storage.from(BUCKET);

    if (body.action === "open") {
      // Keep the photo as it is today before anything is replaced; a second run reuses that copy.
      let signed = await store.createSignedUrl(original, 600);
      if (!signed.data?.signedUrl) {
        const copied = await store.copy(body.path, original);
        if (copied.error) return json({ error: `Photo not found: ${copied.error.message}` }, 404);
        signed = await store.createSignedUrl(original, 600);
      }
      if (!signed.data?.signedUrl) return json({ error: "Photo not found" }, 404);
      const schema = { google: collectSchema("google"), jsonSchema: collectSchema("json_schema") };
      const read = await geminiVisionJson(signed.data.signedUrl, body.side === "front" ? COLLECT_FRONT_PROMPT : COLLECT_BACK_PROMPT,
        SCAN_MODEL, body.side === "front" ? 2048 : 1024, { temperature: 0, schema });
      if (read === null) return json({ error: `Photo read failed (${lastGeminiFailure ?? "error"})` }, lastGeminiFailure === "rate_limited" ? 429 : 503);
      const crop = readCrop(read);
      return json({ url: signed.data.signedUrl, box_2d: crop.box, rotation_needed: crop.rotation });
    }

    // save: never replace a photo whose untouched copy is missing.
    const kept = await store.createSignedUrl(original, 60);
    if (!kept.data?.signedUrl) return json({ error: "Open the photo first so its original is kept" }, 409);
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(body.image), (c) => c.charCodeAt(0)); } catch { return json({ error: { image: ["Not a valid image"] } }, 400); }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: { image: ["Must be a JPEG"] } }, 400);
    const up = await store.upload(body.path, bytes, { contentType: "image/jpeg", upsert: true });
    if (up.error) throw up.error;
    console.log(`[recrop-photo] replaced ${body.path} (${bytes.length} bytes)`);
    return json({ ok: true });
  } catch (e) {
    console.error("[recrop-photo]", e);
    return json({ error: "Re-crop failed. Please try again." }, 500);
  }
});
