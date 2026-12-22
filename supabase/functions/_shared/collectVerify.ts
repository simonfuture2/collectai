// Add to Collection photo checks: one front and one back photo of the same card.
// Pure rules (no Deno/browser APIs) so the edge function, the app and the tests share them.
import { classifyScan, CROP_PROMPT, CROP_PROPS, SCAN_PROMPT, type ScanCard } from "./scanRejection.ts";
import { normalizeGame } from "./cardMatching.ts";
import { SLAB_SCHEMA_PROPS, SLAB_SCHEMA_REQUIRED, type SlabRead } from "./slabLabel.ts";

export type Side = "front" | "back";
export const COLLECT_IMAGE_TYPES = ["card_front", "card_back", "slab_front", "slab_back", "not_a_card", "multiple_cards"] as const;
export const HOLDERS = ["none", "sleeve", "toploader", "slab"] as const;
export type Holder = (typeof HOLDERS)[number];

const EXTRA = `
Also return these extra fields in the same JSON object:
- "corners_visible": true only when all four corners of the card are inside the photo.
- "heavy_glare": true when a strong reflection hides a large part of the card.
- "holder": "none" | "sleeve" | "toploader" | "slab" (a soft sleeve, a rigid toploader, or a graded slab around the card).
- "standard_card_shape": true when the card has the usual trading-card proportions (about 63 x 88 mm).`;

export const COLLECT_FRONT_PROMPT = SCAN_PROMPT + EXTRA + `\n- "back_game": always "".`;

export const COLLECT_BACK_PROMPT = `This photo should show the BACK of ONE trading card, or the BACK of ONE graded slab. Decide what it shows. Return JSON only:
{"image_type":"card_front|card_back|slab_front|slab_back|not_a_card|multiple_cards","quality":{"blurry":false,"glare_on_text":false,"card_cut_off":false,"too_dark":false},"readable":false,"card":null,"corners_visible":true,"heavy_glare":false,"holder":"none","standard_card_shape":true,"back_game":""}
- image_type: card_back = the back of ONE card (the logo/pattern side, or the stats side of a sports card). slab_back = the back of ONE graded slab. card_front = the printed front with the card's name and artwork. multiple_cards = more than one card. not_a_card = anything else.
- quality: blurry = details are smeared. card_cut_off = part of the card is outside the photo. too_dark = too little light. glare_on_text = a reflection covers printed text.
- Always set readable to false and card to null: never name a card from its back.
- back_game: the game this card back belongs to, from its design: pokemon, magic, yugioh, one piece, lorcana, dragon ball, baseball, basketball, football, hockey, soccer. Use "" when you cannot tell.` + EXTRA + CROP_PROMPT;

const str = { type: "string" };
const bool = { type: "boolean" };
const CARD_PROPS = { game: str, name: str, collector_number: str, set_total: str, set_code: str, set: str, variant: str, language: str };

/** Same shape for both photos and both Gemini routes. */
export function collectSchema(dialect: "google" | "json_schema") {
  const g = dialect === "google";
  const obj = (properties: Record<string, unknown>, required: string[], nullable = false) =>
    g ? { type: "object", properties, required, ...(nullable ? { nullable: true } : {}) }
      : { type: nullable ? ["object", "null"] : "object", properties, required, additionalProperties: false };
  return obj({
    image_type: { type: "string", enum: [...COLLECT_IMAGE_TYPES] },
    quality: obj({ blurry: bool, glare_on_text: bool, card_cut_off: bool, too_dark: bool }, ["blurry", "glare_on_text", "card_cut_off", "too_dark"]),
    readable: bool,
    card: obj({ ...CARD_PROPS, slab: obj(SLAB_SCHEMA_PROPS, SLAB_SCHEMA_REQUIRED, true) }, [...Object.keys(CARD_PROPS), "slab"], true),
    corners_visible: bool, heavy_glare: bool, holder: { type: "string", enum: [...HOLDERS] }, standard_card_shape: bool, back_game: str,
    ...CROP_PROPS,
  }, ["image_type", "quality", "readable", "card", "corners_visible", "heavy_glare", "holder", "standard_card_shape", "back_game", "box_2d", "rotation_needed"]);
}

export const SLEEVE_WARNING = "Your card is in a sleeve. That's OK, but the grade estimate is better without it.";
export const CASE_WARNING = "Take it out of the case for a better grade estimate.";
export const MISMATCH_TEXT = "This photo shows a different card from the one you picked.";

export type PairVerdict = {
  ok: boolean; retake: Side | null; message: string | null; warnings: string[]; card: ScanCard | null;
};

const truthy = (v: unknown) => v === true || v === "true";
const again = (side: Side, problem: string) => `The ${side} photo ${problem}. Let's take it again.`;

// deno-lint-ignore no-explicit-any
function qualityProblem(r: any): string | null {
  if (truthy(r?.quality?.card_cut_off) || r?.corners_visible === false || r?.corners_visible === "false") return "cuts off part of the card";
  if (truthy(r?.quality?.too_dark)) return "is too dark";
  if (truthy(r?.quality?.blurry)) return "is blurry";
  if (truthy(r?.heavy_glare)) return "has too much glare";
  return null;
}

/** First failing check wins; the front is checked first so a good back is kept. */
// deno-lint-ignore no-explicit-any
export function verifyPair(frontReply: any, backReply: any): PairVerdict {
  const f = Array.isArray(frontReply) ? frontReply[0] : frontReply;
  const b = Array.isArray(backReply) ? backReply[0] : backReply;
  const fail = (side: Side, problem: string): PairVerdict => ({ ok: false, retake: side, message: again(side, problem), warnings: [], card: null });

  const fType = String(f?.image_type ?? "");
  if (fType === "card_back" || fType === "slab_back") return fail("front", "shows the back of the card");
  if (fType === "multiple_cards") return fail("front", "has more than one card in it");
  if (fType !== "card_front" && fType !== "slab_front") return fail("front", "doesn't show a card");
  const fq = qualityProblem(f);
  if (fq) return fail("front", fq);
  const scan = classifyScan(f);
  if (scan.rejected || !scan.card) return fail("front", scan.reason === "glare_on_text" ? "has too much glare" : "is too hard to read");

  const bType = String(b?.image_type ?? "");
  if (bType === "card_front" || bType === "slab_front") return fail("back", "shows the front of the card");
  if (bType === "multiple_cards") return fail("back", "has more than one card in it");
  if (bType !== "card_back" && bType !== "slab_back") return fail("back", "doesn't show a card");
  const bq = qualityProblem(b);
  if (bq) return fail("back", bq);

  const frontGame = normalizeGame(scan.card.game), backGame = normalizeGame(b?.back_game);
  if (frontGame && backGame && backGame !== "unknown" && frontGame !== backGame) return fail("back", "is from a different card game than the front");
  // A graded slab stays in its case: both sides are slab photos, and there is nothing to take out.
  const isSlab = fType === "slab_front";
  if (isSlab && bType !== "slab_back" && String(b?.holder ?? "") !== "slab") return fail("back", "doesn't show the back of the slab");
  if (!isSlab && f?.standard_card_shape === true && b?.standard_card_shape === false) return fail("back", "shows a different card shape than the front");

  const holders = [String(f?.holder ?? "none"), String(b?.holder ?? "none")];
  const warnings: string[] = [];
  if (isSlab) { /* no case or sleeve advice for a slab */ }
  else if (holders.some(h => h === "toploader" || h === "slab")) warnings.push(CASE_WARNING);
  else if (holders.includes("sleeve")) warnings.push(SLEEVE_WARNING);
  return { ok: true, retake: null, message: null, warnings, card: scan.card };
}

export type CollectOption = { productId: number; name: string; set: string | null; number: string | null; finish: string; ladder: Record<string, number> };

/** What the screen shows after the checks; stored in collection_drafts.extracted. */
export type CollectResult = {
  ok: boolean; retake: Side | null; message: string | null; warnings: string[];
  level: "EXACT" | "PARTIAL" | "NONE" | null; needsConfirmation: boolean; mismatch: boolean;
  printed: ScanCard | null; options: CollectOption[]; selectedId: number | null;
  /** Set for a graded slab: what the label says, where to verify it, and the card that already holds this cert. */
  slab?: (SlabRead & { verify_url: string | null; rung: string | null }) | null;
  duplicateCardId?: string | null;
};

/** A card handed over from Price Check must be one of the finishes the front photo matches. */
export function expectedChoice(options: CollectOption[], expectedId: number | null | undefined): "none" | "match" | "mismatch" {
  if (!expectedId) return "none";
  return options.some(o => Number(o.productId) === Number(expectedId)) ? "match" : "mismatch";
}

/** Ready to become a card: checks passed, one priced card chosen, nothing left to confirm. */
export const readyToAdd = (r: Partial<CollectResult> | null | undefined, pricechartingId: unknown): boolean =>
  !!r?.ok && !r.needsConfirmation && !r.mismatch && !r.duplicateCardId && Number(pricechartingId) > 0 &&
  (r.options ?? []).some(o => Number(o.productId) === Number(pricechartingId));
