// Live card scanner: thresholds, pure geometry/hash helpers and the OpenCV pipeline.
// Pure helpers are tested in liveDetect.test.mts; OpenCV functions take `cv` as an argument.
import { validBox, type Turn } from "../../supabase/functions/_shared/scanRejection.ts";

/* ------------------------------ thresholds ------------------------------ */
export const LIVE = {
  FRAME_WIDTH: 360,          // analysis frame width (px)
  FRAME_INTERVAL_MS: 100,    // ~10 frames a second
  CARD_ASPECT: 63 / 88,      // short side / long side
  ASPECT_TOLERANCE: 0.15,    // ±15%
  SLAB_ASPECT: 0.585,        // PSA/BGS slab short/long
  SLAB_TOLERANCE: 0.12,
  MIN_COVERAGE: 0.12,        // of frame area
  MAX_COVERAGE: 0.9,
  CLOSER_BELOW: 0.25,        // found but smaller than this → "Move closer"
  EMA_ALPHA: 0.45,           // corner smoothing (higher = follows faster)
  LOST_AFTER_MS: 300,
  SLOW_FRAME_MS: 150,        // slower than this (median) → fixed guides
  SLOW_SAMPLE: 15,
  CANNY_LOW: 50,
  CANNY_HIGH: 150,
  APPROX_EPS: 0.02,
  CROP_PAD: 0.03,           // extra margin kept around the card on every side
  MAX_LONG_EDGE: 2000,      // sent card keeps its real size up to this (px)
  JPEG_QUALITY: 0.85,
  ERROR_PAUSE_MS: 2_000,
  RESULT_MS: 1_200,         // show "Found – name" this long
} as const;

export type Pt = { x: number; y: number };
export type Quad = [Pt, Pt, Pt, Pt]; // tl, tr, br, bl

/* ------------------------------ geometry ------------------------------ */
export function orderCorners(pts: Pt[]): Quad {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...pts].sort((a, b) => a.y - a.x - (b.y - b.x));
  return [bySum[0], byDiff[0], bySum[3], byDiff[3]];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export function quadSize(q: Quad) {
  const w = (dist(q[0], q[1]) + dist(q[3], q[2])) / 2;
  const h = (dist(q[0], q[3]) + dist(q[1], q[2])) / 2;
  return { w, h };
}

/** "card" | "slab" | null by the shape's short/long ratio. */
export function shapeKind(w: number, h: number): "card" | "slab" | null {
  if (w <= 0 || h <= 0) return null;
  const r = Math.min(w, h) / Math.max(w, h);
  if (Math.abs(r - LIVE.CARD_ASPECT) <= LIVE.CARD_ASPECT * LIVE.ASPECT_TOLERANCE) return "card";
  if (Math.abs(r - LIVE.SLAB_ASPECT) <= LIVE.SLAB_ASPECT * LIVE.SLAB_TOLERANCE) return "slab";
  return null;
}

export const coverageOk = (c: number) => c >= LIVE.MIN_COVERAGE && c <= LIVE.MAX_COVERAGE;

export function emaQuad(prev: Quad | null, next: Quad, alpha: number = LIVE.EMA_ALPHA): Quad {
  if (!prev) return next;
  return next.map((p, i) => ({ x: prev[i].x + alpha * (p.x - prev[i].x), y: prev[i].y + alpha * (p.y - prev[i].y) })) as Quad;
}

/** Average corner movement between two quads, in the same units as the points. */
export function quadMotion(a: Quad | null, b: Quad | null): number {
  if (!a || !b) return Infinity;
  return a.reduce((s, p, i) => s + dist(p, b[i]), 0) / 4;
}

/** Widens a quad by `pad` of its size on every side (about its centre), kept inside a w×h picture. */
export function padQuad(q: Quad, pad: number, w: number, h: number): Quad {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4, k = 1 + 2 * pad;
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  return q.map(p => ({ x: clamp(cx + (p.x - cx) * k, w), y: clamp(cy + (p.y - cy) * k, h) })) as Quad;
}

/** Output size for a flattened card: its real size in the photo, shrunk only when the long edge passes `maxLong`. */
export function cardOutputSize(q: Quad, maxLong: number = LIVE.MAX_LONG_EDGE, kind?: "card" | "slab"): { w: number; h: number } {
  const { w, h } = quadSize(q);
  const k = Math.min(1, maxLong / Math.max(w, h, 1));
  if (!kind) return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  // A known shape is flattened to its exact proportions: 63:88 for a card, the slab shape for a slab.
  const long = Math.max(1, Math.round(Math.max(w, h) * k));
  const short = Math.max(1, Math.round(long * (kind === "slab" ? LIVE.SLAB_ASPECT : LIVE.CARD_ASPECT)));
  return h >= w ? { w: short, h: long } : { w: long, h: short };
}

/** Flattened picture with `pad` of the card's own size kept around it: full size, and where the card sits inside it. */
export function paddedLayout(q: Quad, kind: "card" | "slab" | undefined, pad: number, maxLong: number = LIVE.MAX_LONG_EDGE) {
  const inner = cardOutputSize(q, maxLong / (1 + 2 * pad), kind);
  const mx = Math.floor(inner.w * pad), my = Math.floor(inner.h * pad);
  return { w: inner.w + 2 * mx, h: inner.h + 2 * my, x: mx, y: my, cw: inner.w, ch: inner.h };
}

/** The photo read's box ([ymin, xmin, ymax, xmax], 0-1000) as a quad in a w×h picture; null when it is not usable. */
export function boxToQuad(box: unknown, w: number, h: number): Quad | null {
  const b = validBox(box);
  if (!b || w <= 0 || h <= 0) return null;
  const [y0, x0, y1, x1] = [b[0] * h / 1000, b[1] * w / 1000, b[2] * h / 1000, b[3] * w / 1000];
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
}

/** Clockwise turn for a w×h picture: first the turn that puts the text upright, then the long side is made vertical. */
export function finalTurn(w: number, h: number, rotation: number): Turn {
  const r: Turn = rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0;
  const side = r === 90 || r === 270;
  const wide = (side ? h : w) > (side ? w : h);
  return ((r + (wide ? 90 : 0)) % 360) as Turn;
}

/** On-screen guide box (63:88): 60% of screen height in portrait, 70% in landscape, clear of the side controls. */
export const GUIDE = { PORTRAIT_H: 0.6, LANDSCAPE_H: 0.7, PORTRAIT_SIDE: 68, PORTRAIT_TOP: 64, LANDSCAPE_LEFT: 236, LANDSCAPE_RIGHT: 152, HINT_ROOM: 56 } as const;
/** `bottomTop` is where the portrait bottom controls start (0 = unknown); the box shrinks rather than run under them. */
export function guideBox(cw: number, ch: number, bottomTop = 0): { x: number; y: number; w: number; h: number } {
  const land = cw > ch;
  const room = Math.max(80, land ? cw - GUIDE.LANDSCAPE_LEFT - GUIDE.LANDSCAPE_RIGHT : cw - 2 * GUIDE.PORTRAIT_SIDE);
  const top = land ? 8 : GUIDE.PORTRAIT_TOP;
  const bottom = land ? ch - GUIDE.HINT_ROOM : bottomTop > 0 ? bottomTop - 8 : ch;
  const h = Math.min(ch * (land ? GUIDE.LANDSCAPE_H : GUIDE.PORTRAIT_H), room / LIVE.CARD_ASPECT, Math.max(80, bottom - top));
  const w = h * LIVE.CARD_ASPECT;
  // Landscape: centred with room for the hint line right under it. Portrait: sits right above the hint line and tray.
  const want = land ? (top + bottom - h) / 2 : bottomTop > 0 ? bottom - h : ch * 0.4 - h / 2;
  const y = Math.min(Math.max(want, top), Math.max(top, bottom - h));
  // Centred on the screen; on a narrow landscape phone it slides just far enough to clear the side columns.
  const x = land ? Math.min(Math.max((cw - w) / 2, GUIDE.LANDSCAPE_LEFT), Math.max(GUIDE.LANDSCAPE_LEFT, cw - GUIDE.LANDSCAPE_RIGHT - w)) : (cw - w) / 2;
  return { x, y, w, h };
}

/* ------------------------------ scan state ------------------------------ */
export type ScanState = "searching" | "closer" | "steady" | "capturing";

export const FALLBACK_HINT = "Line the card up in the box, then tap the button.";

export const PILL: Record<ScanState, string> = {
  searching: "Put the card inside the box",
  closer: "Move closer",
  steady: "Hold still",
  capturing: "Checking price...",
};

/* ------------------------------ scanner phases ------------------------------ */
export type ScanPhase = "idle" | "searching" | "tracking" | "steady" | "capturing" | "checking" | "result" | "error" | "rejected";

/** Phases where the frame loop must not analyse frames. */
export const loopPaused = (p: ScanPhase) => p === "capturing" || p === "checking" || p === "idle" || p === "rejected";

/** Live (not capturing) phase from detection results. */
export const trackPhase = (found: boolean, coverage: number): ScanPhase =>
  !found ? "searching" : coverage < LIVE.CLOSER_BELOW ? "tracking" : "steady";

/* ------------------------------ pickers ------------------------------ */
export const GAMES: { id: string; label: string; category?: string }[] = [
  { id: "auto", label: "Any game" },
  { id: "pokemon", label: "Pokémon", category: "pokemon-cards" },
  { id: "onepiece", label: "One Piece", category: "onepiece-cards" },
  { id: "magic", label: "Magic", category: "magic-cards" },
  { id: "yugioh", label: "Yu-Gi-Oh!", category: "yugioh-cards" },
  { id: "lorcana", label: "Lorcana", category: "lorcana-cards" },
  { id: "dragonball", label: "Dragon Ball", category: "dragon-ball-cards" },
  { id: "sports", label: "Sports" },
  { id: "other", label: "Other TCG" },
];
export const categoryFor = (gameId: string) => GAMES.find(g => g.id === gameId)?.category;

export const LANGUAGES = [
  { id: "any", flag: "🌐", label: "Any" },
  { id: "english", flag: "🇺🇸", label: "English" },
  { id: "japanese", flag: "🇯🇵", label: "Japanese" },
  { id: "korean", flag: "🇰🇷", label: "Korean" },
  { id: "chinese", flag: "🇨🇳", label: "Chinese" },
] as const;
export type LangId = typeof LANGUAGES[number]["id"];
export const nextLanguage = (id: string): LangId => {
  const i = LANGUAGES.findIndex(l => l.id === id);
  return LANGUAGES[(i + 1) % LANGUAGES.length].id;
};
export const flagFor = (lang: string | null | undefined) =>
  lang === "japanese" ? "🇯🇵" : lang === "korean" ? "🇰🇷" : lang === "chinese" ? "🇨🇳" : null;

/** Plain-words pill message for a failed price check. */
export function errorPill(status: number | null): { text: string; hardPause: boolean } {
  if (status === 429) return { text: "You've hit 100 scans this hour – try again later", hardPause: true };
  if (status === 422) return { text: "Couldn't read that card – try less glare", hardPause: false };
  return { text: "Busy – trying again", hardPause: false };
}

/* ------------------------------ pixel helpers (no OpenCV) ------------------------------ */
export function toGray(d: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(d.length / 4);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return g;
}

/** Variance of a 4-neighbour Laplacian over a grayscale image. */
export function laplacianVariance(g: ArrayLike<number>, w: number, h: number): number {
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const v = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
    sum += v; sq += v * v; n++;
  }
  if (!n) return 0;
  const m = sum / n;
  return sq / n - m * m;
}

export function meanAbsDiff(a: ArrayLike<number> | null, b: ArrayLike<number>): number {
  if (!a || a.length !== b.length) return Infinity;
  let s = 0;
  for (let i = 0; i < b.length; i++) s += Math.abs(a[i] - b[i]);
  return s / b.length;
}

/* ------------------------------ OpenCV pipeline ------------------------------ */
// deno-lint-ignore no-explicit-any
type CV = any;

let cvPromise: Promise<CV> | null = null;
/** Lazy-loads OpenCV.js once. Rejects after 20 s. */
export function loadOpenCV(): Promise<CV> {
  if (cvPromise) return cvPromise;
  cvPromise = new Promise<CV>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("OpenCV timeout")), 20_000);
    import("@techstark/opencv-js").then((mod: any) => {
      const cv = mod.default ?? mod;
      const done = (c: CV) => { clearTimeout(timer); resolve({ cv: c }); };
      if (cv?.Mat) return done(cv);
      if (typeof cv?.then === "function") return cv.then((c: CV) => done(c));
      cv.onRuntimeInitialized = () => done(cv);
    }).catch((e) => { clearTimeout(timer); reject(e); });
  }).then((w: any) => w.cv);
  return cvPromise;
}

export type Detection = { quad: Quad; coverage: number; kind: "card" | "slab"; sharpness: number };

/** Finds the largest card-like (or slab-like) convex quad in a small frame canvas. */
export function detectCard(cv: CV, frame: HTMLCanvasElement): Detection | null {
  const W = frame.width, H = frame.height;
  const src = cv.imread(frame);
  const gray = new cv.Mat(), edges = new cv.Mat(), contours = new cv.MatVector(), hier = new cv.Mat();
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  let best: { quad: Quad; area: number; kind: "card" | "slab" } | null = null;
  let slab: typeof best = null;
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, edges, new cv.Size(5, 5), 0);
    cv.Canny(edges, edges, LIVE.CANNY_LOW, LIVE.CANNY_HIGH);
    cv.dilate(edges, edges, kernel);
    cv.findContours(edges, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      const area = cv.contourArea(c);
      const cov = area / (W * H);
      if (!coverageOk(cov)) { c.delete(); continue; }
      const approx = new cv.Mat();
      cv.approxPolyDP(c, approx, LIVE.APPROX_EPS * cv.arcLength(c, true), true);
      if (approx.rows === 4 && cv.isContourConvex(approx)) {
        const pts: Pt[] = [];
        for (let k = 0; k < 4; k++) pts.push({ x: approx.data32S[k * 2], y: approx.data32S[k * 2 + 1] });
        const quad = orderCorners(pts);
        const { w, h } = quadSize(quad);
        const kind = shapeKind(w, h);
        if (kind === "card" && (!best || area > best.area)) best = { quad, area, kind };
        if (kind === "slab" && (!slab || area > slab.area)) slab = { quad, area, kind };
      }
      approx.delete(); c.delete();
    }
    const pick = best ?? slab;
    if (!pick) return null;
    // Sharpness inside the shape's bounding box.
    const xs = pick.quad.map(p => p.x), ys = pick.quad.map(p => p.y);
    const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys));
    const rw = Math.min(W - x0, Math.max(...xs) - x0), rh = Math.min(H - y0, Math.max(...ys) - y0);
    let sharpness = 0;
    if (rw > 8 && rh > 8) {
      const roi = gray.roi(new cv.Rect(x0, y0, rw, rh));
      const lap = new cv.Mat(), mean = new cv.Mat(), sd = new cv.Mat();
      cv.Laplacian(roi, lap, cv.CV_64F);
      cv.meanStdDev(lap, mean, sd);
      sharpness = sd.data64F[0] ** 2;
      roi.delete(); lap.delete(); mean.delete(); sd.delete();
    }
    return { quad: pick.quad, coverage: pick.area / (W * H), kind: pick.kind, sharpness };
  } finally {
    src.delete(); gray.delete(); edges.delete(); contours.delete(); hier.delete(); kernel.delete();
  }
}

/** Flattens the quad (in `source` pixel coords) into an upright card canvas at the card's real size. */
export function warpCard(cv: CV, source: HTMLCanvasElement, quad: Quad, kind?: "card" | "slab", pad = 0): HTMLCanvasElement {
  const { w: ow, h: oh, x, y, cw, ch } = paddedLayout(quad, kind, pad);
  const src = cv.imread(source), dst = new cv.Mat();
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, quad.flatMap(p => [p.x, p.y]));
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [x, y, x + cw, y, x + cw, y + ch, x, y + ch]);
  const M = cv.getPerspectiveTransform(from, to);
  const out = document.createElement("canvas");
  try {
    cv.warpPerspective(src, dst, M, new cv.Size(ow, oh), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    cv.imshow(out, dst);
  } finally { src.delete(); dst.delete(); from.delete(); to.delete(); M.delete(); }
  return out;
}

/** Plain crop (fallback mode): the axis-aligned rect of the quad, at its real size. */
export function cropCard(source: HTMLCanvasElement, quad: Quad): HTMLCanvasElement {
  const xs = quad.map(p => p.x), ys = quad.map(p => p.y);
  const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys));
  const w = Math.min(source.width - x0, Math.max(...xs) - x0), h = Math.min(source.height - y0, Math.max(...ys) - y0);
  const k = Math.min(1, LIVE.MAX_LONG_EDGE / Math.max(w, h, 1));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k));
  out.getContext("2d")!.drawImage(source, x0, y0, w, h, 0, 0, out.width, out.height);
  return out;
}
