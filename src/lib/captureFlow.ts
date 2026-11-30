// Step-by-step "Scan to Collection" capture rules (front, then back, then review).

export type CaptureStep = "front" | "back" | "review";

export interface PhotoPair<T> { front: T; back: T | null }

/** Which step the capture screen shows for the photos taken so far. */
export function captureStep(front: unknown | null, back: unknown | null): CaptureStep {
  if (!front) return "front";
  if (!back) return "back";
  return "review";
}

/** Pairs uploaded photos in order: 1st = front, 2nd = back, 3rd = next card's front… */
export function pairPhotos<T>(files: T[]): PhotoPair<T>[] {
  const pairs: PhotoPair<T>[] = [];
  for (let i = 0; i < files.length; i += 2) pairs.push({ front: files[i], back: files[i + 1] ?? null });
  return pairs;
}

/** Swaps front and back of one pair (only when it has both). */
export function swapPair<T>(pairs: PhotoPair<T>[], index: number): PhotoPair<T>[] {
  return pairs.map((p, i) => (i === index && p.back ? { front: p.back, back: p.front } : p));
}

/** Cards can be added only when every pair has both sides. */
export function canAddPairs<T>(pairs: PhotoPair<T>[]): boolean {
  return pairs.length > 0 && pairs.every((p) => p.front && p.back);
}
