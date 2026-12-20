import type { PriceCandidate } from "@/lib/packRip";

export type ScanMode = "price" | "collection" | "insight";

export type SealedChase = { rank: number; name: string; rawPrice: number | null; psa10?: number | null };

export type LiveTile = {
  id: string;                 // priceCheckId, or a temp id while checking
  kind: "card" | "sealed";
  status: "checking" | "done" | "nomatch";
  preview: string | null;     // object URL or signed URL of the flattened card
  imagePath: string | null;
  backPath?: string | null;   // back photo (collection saves need it)
  matchLevel?: "EXACT" | "PARTIAL" | "NONE";
  needsConfirmation?: boolean;
  printed?: { name?: string; collector_number?: string; set_total?: string; set?: string; variant?: string };
  candidates: PriceCandidate[];
  selectedId: number | null;
  language: string | null;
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

export const MODE_LABEL: Record<ScanMode, string> = { price: "Price check", collection: "Add to collection", insight: "Insights" };

export const ebaySoldUrl = (q: string) =>
  `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1`;
