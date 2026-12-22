import type { PriceCandidate } from "@/lib/packRip";
import { finishOf, slabFinishLabel, type SlabRead } from "@/lib/slabLabel";

export type ScanMode = "price" | "insight";

export type SealedChase = { rank: number; name: string; rawPrice: number | null; psa10?: number | null };

/** A graded slab read off its label, with the price rung for its grade. */
export type TileSlab = SlabRead & { rung?: string | null; verify_url?: string | null; duplicate_card_id?: string | null };

export type LiveTile = {
  id: string;                 // priceCheckId, or a temp id while checking
  kind: "card" | "sealed";
  status: "checking" | "done" | "nomatch";
  preview: string | null;     // object URL or signed URL of the flattened card
  imagePath: string | null;
  matchLevel?: "EXACT" | "PARTIAL" | "NONE";
  needsConfirmation?: boolean;
  printed?: { name?: string; collector_number?: string; set_total?: string; set?: string; variant?: string };
  candidates: PriceCandidate[];
  selectedId: number | null;
  language: string | null;
  slab?: TileSlab | null;
  savedCardId: string | null;
  at: number;
  // sealed
  sealed?: { name: string; set: string | null; price: number | null; url: string; chase: SealedChase[] };
};

export const selectedOf = (t: LiveTile) => t.needsConfirmation ? null : t.candidates.find(c => c.productId === t.selectedId) ?? t.candidates[0] ?? null;

const finishKey = (c: PriceCandidate) => (c.parallel ?? c.name.match(/\[([^\]]+)\]/)?.[1] ?? "Normal").trim().toLowerCase();
export const isDuplicateTile = (tiles: LiveTile[], candidate: LiveTile) => {
  const chosen = selectedOf(candidate);
  if (!chosen) return false;
  return tiles.some(t => {
    const existing = selectedOf(t);
    return existing?.productId === chosen.productId && finishKey(existing) === finishKey(chosen);
  });
};

/** Finish to show for a tile's card: for a slab, the label's words replace an unmarked list entry. */
export const tileFinish = (t: LiveTile, c: PriceCandidate) => (t.slab ? slabFinishLabel(finishOf(c.name), t.slab) : finishOf(c.name));
/** A slab's price is only ever the list price for its own grade; null when the list has none. */
export const slabPrice = (t: LiveTile, c: PriceCandidate | null): number | null => {
  const v = t.slab?.rung ? Number(c?.ladder?.[t.slab.rung]) : NaN;
  return Number.isFinite(v) && v > 0 ? v : null;
};

export const MODE_LABEL: Record<ScanMode, string> = { price: "Price check", insight: "Insights" };

export const ebaySoldUrl = (q: string) =>
  `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1`;
