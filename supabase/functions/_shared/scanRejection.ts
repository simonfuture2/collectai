// Price Check gate: what the photo shows is decided BEFORE any card lookup.
// Pure rules (no Deno/browser APIs) so the edge function, the app and the tests share them.

import { normalizeSlab, SLAB_PROMPT, SLAB_SCHEMA_PROPS, SLAB_SCHEMA_REQUIRED } from "./slabLabel.ts";

/** One model for every card-photo read, so Price Check and Add to Collection read cards identically. */
export const SCAN_MODEL = "gemini-3.5-flash";

export const IMAGE_TYPES = ["card_front", "card_back", "slab_front", "not_a_card", "multiple_cards"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
export const QUALITY_FLAGS = ["blurry", "glare_on_text", "card_cut_off", "too_dark"] as const;
export type QualityFlag = (typeof QUALITY_FLAGS)[number];
export type Quality = Record<QualityFlag, boolean>;
export type RejectReason = "card_back" | "not_a_card" | "multiple_cards" | QualityFlag | "unreadable" | "no_edges";

/** Shown when neither the corner finder nor the photo read can say where the card is. */
export const EDGES_TEXT = "I couldn't find the card's edges. Try a plain, darker background.";

export const REJECTION_TEXT: Record<RejectReason, string> = {
  card_back: "That's the back. Flip it over and try again.",
  not_a_card: "I can't see a card. Put the card inside the box.",
  multiple_cards: "One card at a time, please.",
  blurry: "Too blurry. Hold still and try again.",
  glare_on_text: "Too shiny. Tilt the card away from the light.",
  card_cut_off: "Move back so the whole card fits in the box.",
  too_dark: "Too dark. Turn on the flash or find more light.",
  unreadable: "I couldn't read that card. Move closer and try again.",
  no_edges: EDGES_TEXT,
};
export const rejectionText = (reason: unknown): string =>
  REJECTION_TEXT[reason as RejectReason] ?? REJECTION_TEXT.unreadable;

/** Which quality problem to name when a front can't be read (first match wins). */
const QUALITY_ORDER: QualityFlag[] = ["card_cut_off", "too_dark", "blurry", "glare_on_text"];

export type ScanCard = {
  name: string; collector_number?: string | null; set_total?: string | null; set_code?: string | null; number?: string | null; set?: string | null; year?: string | null;
  language?: string | null; variant?: string | null; game?: string | null;
  // deno-lint-ignore no-explicit-any
  slab?: any;
};

export type Turn = 0 | 90 | 180 | 270;
export type Box = [number, number, number, number]; // ymin, xmin, ymax, xmax, each 0-1000

export type ScanVerdict = {
  rejected: boolean; reason: RejectReason | null;
  imageType: ImageType; quality: Quality; readable: boolean; card: ScanCard | null;
  /** Where the card is in the photo, and the clockwise turn that puts its text the right way up. */
  box: Box | null; rotation: Turn;
};

/** Asked in the same read as the gate, for every card photo (front or back). */
export const CROP_PROMPT = `
Also return these two fields in the same JSON object:
- "box_2d": the bounding box of the ONE card (for a graded slab: the whole slab, label included) as [ymin, xmin, ymax, xmax], each a whole number from 0 to 1000 relative to the photo's height and width. Use [] when there is no single card.
- "rotation_needed": "0", "90", "180" or "270" = how many degrees CLOCKWISE this photo must be turned so the card's printed text reads the right way up (for a slab: so the grading label is at the top; for a card back: so the back design is upright). Use "0" when it is already upright or you cannot tell.`;

/** A usable box: four numbers inside 0-1000 with a real width and height. */
export function validBox(box: unknown): Box | null {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const [y0, x0, y1, x1] = box.map((v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN));
  if (![y0, x0, y1, x1].every((v) => Number.isFinite(v) && v >= 0 && v <= 1000)) return null;
  if (y1 - y0 < 50 || x1 - x0 < 50) return null;
  return [y0, x0, y1, x1];
}

/** Reads the box and the turn from a model reply; anything unexpected becomes "no box" / "no turn". */
// deno-lint-ignore no-explicit-any
export function readCrop(reply: any): { box: Box | null; rotation: Turn } {
  const r = Array.isArray(reply) ? reply[0] : reply;
  const deg = Number(r?.rotation_needed);
  return { box: validBox(r?.box_2d), rotation: deg === 90 || deg === 180 || deg === 270 ? deg : 0 };
}

export const SCAN_PROMPT = `Look at this photo and decide what it shows BEFORE reading anything. Return JSON only:
{"image_type":"card_front|card_back|slab_front|not_a_card|multiple_cards","quality":{"blurry":false,"glare_on_text":false,"card_cut_off":false,"too_dark":false},"readable":true,"card":{"game":"","name":"","collector_number":"","set_total":"","set_code":"","set":"","variant":"","language":"","slab":null}}
- image_type: card_front = the printed front of ONE trading card. slab_front = the front of ONE card sealed in a hard plastic grading case with a label at the top. card_back = the back of a card (logo/pattern side). multiple_cards = more than one card in view. not_a_card = anything else (a hand, a table, a blank surface, a screen with no card).
- quality: blurry = the text is smeared. glare_on_text = a reflection covers the name or number. card_cut_off = part of the card is outside the photo. too_dark = too little light to read.
- Only fill 'card' with text you can actually read on this image. Never name a card from a card back, a hand, a table or a blank surface. If neither the name nor collector number is readable, set readable to false. If either one is readable, keep the readable fields and use "" for the other; partial reads are allowed.
- When image_type is not card_front or slab_front, or readable is false, set card to null.
- card.name: full printed card/player name only. collector_number: printed numerator (e.g. "110" from "110/182", or "OP01-120"). set_total: printed denominator, e.g. "182", or "". set_code: printed code such as "DRI", or "". set: only a printed set name, or ""; never infer it from artwork. variant: normal | holo | reverse holo | full art | alt art | "". Do not guess a finish, set, code or total.
- card.game: one of pokemon, magic, yugioh, one piece, lorcana, dragon ball, baseball, basketball, football, hockey, soccer.
- card.language: english, japanese, korean or other, based on the text printed on the card.
Use "" for unknown card fields. Do not guess and do not offer alternates.` + SLAB_PROMPT + CROP_PROMPT;

const str = { type: "string" };
const bool = { type: "boolean" };
const CARD_PROPS = { game: str, name: str, collector_number: str, set_total: str, set_code: str, set: str, variant: str, language: str };
/** Schema fields for the box and the turn (the turn is a string so both routes accept the fixed list). */
export const CROP_PROPS = { box_2d: { type: "array", items: { type: "number" } }, rotation_needed: { type: "string", enum: ["0", "90", "180", "270"] } };

/** Same shape for both routes; `dialect` only changes how "may be null" is written. */
export function scanSchema(dialect: "google" | "json_schema") {
  const g = dialect === "google";
  const obj = (properties: Record<string, unknown>, required: string[], nullable = false) =>
    g ? { type: "object", properties, required, ...(nullable ? { nullable: true } : {}) }
      : { type: nullable ? ["object", "null"] : "object", properties, required, additionalProperties: false };
  return obj({
    image_type: { type: "string", enum: [...IMAGE_TYPES] },
    quality: obj({ blurry: bool, glare_on_text: bool, card_cut_off: bool, too_dark: bool }, [...QUALITY_FLAGS]),
    readable: bool,
    card: obj({ ...CARD_PROPS, slab: obj(SLAB_SCHEMA_PROPS, SLAB_SCHEMA_REQUIRED, true) }, [...Object.keys(CARD_PROPS), "slab"], true),
    ...CROP_PROPS,
  }, ["image_type", "quality", "readable", "card", "box_2d", "rotation_needed"]);
}

const truthy = (v: unknown) => v === true || v === "true";

/**
 * Turn the model's reply into one verdict. Anything but a readable card/slab front is rejected.
 * `cropped: false` means the app could not find the card's corners itself, so the reply must carry a usable box.
 */
// deno-lint-ignore no-explicit-any
export function classifyScan(reply: any, opts: { cropped?: boolean } = {}): ScanVerdict {
  const r = Array.isArray(reply) ? reply[0] : reply;
  const rawCard = r?.card && typeof r.card === "object" ? r.card : null;
  const rawType = String(r?.image_type ?? "").toLowerCase().trim();
  const known = (IMAGE_TYPES as readonly string[]).includes(rawType);
  const imageType: ImageType = known ? (rawType as ImageType) : "not_a_card";
  const quality = Object.fromEntries(QUALITY_FLAGS.map((k) => [k, truthy(r?.quality?.[k])])) as Quality;
  const readable = truthy(r?.readable);
  const base = { imageType, quality, readable, ...readCrop(r) };
  const reject = (reason: RejectReason): ScanVerdict => ({ ...base, rejected: true, reason, card: null });

  if (!known) return reject("unreadable"); // reply not in the agreed shape: never look anything up
  if (imageType === "not_a_card" || imageType === "multiple_cards" || imageType === "card_back") return reject(imageType);
  // A slab's label counts as a read: its name or number is enough to look the card up.
  const slab = imageType === "slab_front" ? normalizeSlab(rawCard?.slab) : null;
  const name = (typeof rawCard?.name === "string" ? rawCard.name.trim() : "") || (slab?.label_name ?? "");
  const number = String(rawCard?.collector_number ?? rawCard?.number ?? "").trim() || (slab?.label_number ?? "");
  if (!readable || (!name && !number)) return reject(QUALITY_ORDER.find((k) => quality[k]) ?? "unreadable");
  if (opts.cropped === false && !base.box) return reject("no_edges");
  return { ...base, rejected: false, reason: null, card: { ...rawCard, name, slab } };
}
