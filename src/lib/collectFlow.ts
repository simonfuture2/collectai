// Guided "Add to Collection" flow rules (pure): steps, numbering, where to resume and photo sizing.
export type CollectStep = "ready" | "front" | "checkFront" | "flip" | "back" | "checkBack" | "checking" | "result" | "added";
export type Side = "front" | "back";

/** Only the six photo steps are numbered; checking and the result show no number. */
export const NUMBERED_STEPS: CollectStep[] = ["ready", "front", "checkFront", "flip", "back", "checkBack"];
export function stepLabel(step: CollectStep): string | null {
  const i = NUMBERED_STEPS.indexOf(step);
  return i < 0 ? null : `Step ${i + 1} of ${NUMBERED_STEPS.length}`;
}

export type DraftState = {
  front_path?: string | null; back_path?: string | null; status?: string | null;
  extracted?: { ok?: boolean; retake?: Side | null } | null;
};

/** Where a returning user continues, from what is already saved. */
export function resumeStep(d: DraftState | null | undefined): CollectStep {
  if (!d?.front_path) return "front";
  if (!d.back_path) return "flip";
  if (d.status === "failed" && d.extracted?.retake) return d.extracted.retake;
  if (d.status === "in_progress" && d.extracted?.ok) return "result";
  return "checking";
}

/** A draft is worth offering to finish only when at least one photo was saved and it was not added. */
export const isResumable = (d: DraftState | null | undefined) => !!d && d.status !== "added" && !!(d.front_path || d.back_path);

/** After a photo is saved: a retaken front goes straight to the checks when the back is already saved. */
export function nextAfterSave(side: Side, d: DraftState): CollectStep {
  if (side === "back") return "checking";
  return d.back_path ? "checking" : "flip";
}

/** The Back button; null closes the screen, undefined hides the button. */
export function backStep(step: CollectStep): CollectStep | null | undefined {
  switch (step) {
    case "ready": return null;
    case "front": return "ready";
    case "checkFront": return "front";
    case "flip": return "front";
    case "back": return "flip";
    case "checkBack": return "back";
    default: return undefined;
  }
}

export const MAX_PHOTO_EDGE = 2000;
export const PHOTO_QUALITY = 0.85;

/** Shrinks so the long edge is at most `max`; never enlarges. */
export function fitWithin(width: number, height: number, max = MAX_PHOTO_EDGE): { width: number; height: number } {
  const long = Math.max(width, height);
  if (!(long > max)) return { width: Math.round(width), height: Math.round(height) };
  const k = max / long;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

export const draftPhotoPath = (userId: string, draftId: string, side: Side) => `${userId}/collect-${draftId}/${side}.jpg`;
/** The untouched copy kept next to each saved photo, for checking. */
export const originalPhotoPath = (userId: string, draftId: string, side: Side) => `${userId}/collect-${draftId}/${side}_original.jpg`;

export type QueueItem = { productId: number; finish: string | null; name?: string | null };
/** Cards handed over from Price Check, one at a time; ignores anything without a PriceCharting id. */
export function toQueue(items: unknown): QueueItem[] {
  if (!Array.isArray(items)) return [];
  return items.filter(i => Number.isInteger(Number(i?.productId)) && Number(i.productId) > 0)
    .map(i => ({ productId: Number(i.productId), finish: i.finish ? String(i.finish) : null, name: i.name ? String(i.name) : null }));
}

export const cleanCardName = (name: string) => name.replace(/\[[^\]]*\]/g, "").replace(/#\s*\S+/g, "").replace(/\s+/g, " ").trim();
export const numberOfTotal = (number?: string | null, total?: string | null) => number ? `${number}${total ? `/${total}` : ""}` : "";
