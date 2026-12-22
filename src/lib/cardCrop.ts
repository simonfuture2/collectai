// One crop path for every scan photo: find the card, flatten or crop it with a small margin, turn it upright.
// Used by Price Check (camera + library), Add to Collection and the admin re-crop tool, so all three save the same picture.
import { LIVE, boxToQuad, cropCard, detectCard, finalTurn, loadOpenCV, padQuad, warpCard, type Quad } from "@/lib/liveDetect";

const MAX_PHOTO_EDGE = 4096; // keeps very large library photos inside what phone browsers can draw
const CV_WAIT_MS = 4000;

const canvasOf = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** A library or camera-app photo as a canvas, with the phone's own rotation already applied. */
export async function loadPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_PHOTO_EDGE / Math.max(bmp.width, bmp.height, 1));
  const out = canvasOf(bmp.width * k, bmp.height * k);
  out.getContext("2d")!.drawImage(bmp, 0, 0, out.width, out.height);
  bmp.close?.();
  return out;
}

/** The same picture, no larger than `max` on its long edge. */
export function shrink(src: HTMLCanvasElement, max: number = LIVE.MAX_LONG_EDGE): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(src.width, src.height, 1));
  if (k === 1) return src;
  const out = canvasOf(src.width * k, src.height * k);
  out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

/** Turns a picture clockwise by 0, 90, 180 or 270 degrees (0 returns the same canvas). */
export function turnCanvas(src: HTMLCanvasElement, deg: number): HTMLCanvasElement {
  if (deg !== 90 && deg !== 180 && deg !== 270) return src;
  const side = deg !== 180;
  const out = canvasOf(side ? src.height : src.width, side ? src.width : src.height);
  const ctx = out.getContext("2d")!;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(deg * Math.PI / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

/**
 * Looks for the card's four corners on the full-size photo and flattens it to a card (63:88) or slab shape
 * with a 3% margin. The search runs on a small copy of this photo; the flattening uses its full-size pixels.
 * Returns null when no card shape is found or the finder isn't available.
 */
export async function findCorners(still: HTMLCanvasElement): Promise<HTMLCanvasElement | null> {
  try {
    const cv = await Promise.race([
      loadOpenCV(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("corner finder not ready")), CV_WAIT_MS)),
    ]);
    const k = Math.min(1, LIVE.FRAME_WIDTH / still.width);
    const small = canvasOf(still.width * k, still.height * k);
    small.getContext("2d")!.drawImage(still, 0, 0, small.width, small.height);
    const det = detectCard(cv, small);
    if (!det) return null;
    const quad = det.quad.map(p => ({ x: p.x / k, y: p.y / k })) as Quad;
    return warpCard(cv, still, quad, det.kind, LIVE.CROP_PAD);
  } catch (e) {
    console.warn("[crop] corners not found", (e as Error)?.message);
    return null;
  }
}

/** Fallback: crops to the photo read's box with the same 3% margin. Null when the box is not usable. */
export function cropToBox(still: HTMLCanvasElement, box: unknown): HTMLCanvasElement | null {
  const q = boxToQuad(box, still.width, still.height);
  return q ? cropCard(still, padQuad(q, LIVE.CROP_PAD, still.width, still.height)) : null;
}

/** Text the right way up (per the photo read), long side vertical. */
export const upright = (card: HTMLCanvasElement, rotation: number): HTMLCanvasElement =>
  turnCanvas(card, finalTurn(card.width, card.height, rotation));

export async function toJpeg(canvas: HTMLCanvasElement, quality: number = LIVE.JPEG_QUALITY): Promise<Blob> {
  const blob: Blob | null = await new Promise(res => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Could not prepare the photo");
  return blob;
}

/** Where the untouched copy of a saved photo lives: front.jpg → front_original.jpg. */
export const originalPath = (path: string) => path.replace(/(\.[a-z0-9]+)?$/i, (ext) => `_original${ext || ".jpg"}`);
