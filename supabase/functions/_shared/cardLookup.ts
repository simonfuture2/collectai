// Printed-fact card lookup shared by price-check and verify-collect-photos:
// stored list first, live PriceCharting/SportsCardsPro only when the stored list has no selectable match.
// deno-lint-ignore-file no-explicit-any
import { fetchProductById, normalizeLadder, scoreSetName, searchCatalogCandidates, searchProducts, type PriceLadder } from "./pricecharting.ts";
import { labelReading, pickSlabOption, slabFinishLabel, type SlabRead } from "./slabLabel.ts";
import { belongsToGame, finishOf, GAME_CATEGORIES, matchLevel, matchingOptions, normalizeGame, normalizeNumber, productNumber, type MatchLevel, type PrintedCard } from "./cardMatching.ts";

export const MAX_CANDIDATES = 8;
const SPORTS = new Set(["baseball-cards", "basketball-cards", "football-cards", "hockey-cards", "soccer-cards"]);

export type LookupCandidate = {
  productId: number; name: string; set: string | null; number: string | null;
  ladder: PriceLadder; url: string; score: number; from: "catalog" | "api";
  parallel?: string | null; rank?: number; japanese?: boolean; matchLevel?: "EXACT" | "PARTIAL";
};

export type LookupResult = {
  category: string | undefined; candidates: LookupCandidate[]; selected: LookupCandidate | null;
  level: MatchLevel; needsConfirmation: boolean; source: "catalog" | "api" | "catalog+api"; liveCalls: number;
};

export async function lookupPrintedCard(
  best: PrintedCard, admin: any, mark: (step: string, since: number) => void = () => {},
): Promise<LookupResult> {
  const category = GAME_CATEGORIES[normalizeGame(best.game)];
  let t = performance.now();
  const byId = new Map<number, LookupCandidate>();
  const stored = category ? await searchCatalogCandidates({ card_name: best.name ?? "", strictReading: best }, MAX_CANDIDATES * 4, admin).catch(() => []) : [];
  for (const c of stored) byId.set(c.product_id, {
    productId: c.product_id, name: c.product_name, set: c.console_name, number: productNumber(c.product_name),
    ladder: c.ladder, url: `https://www.pricecharting.com/game/${c.product_id}`, score: c.score, from: "catalog",
  });
  mark("catalog_ms", t);

  let source: LookupResult["source"] = "catalog";
  let liveCalls = 0;
  if (category && !matchingOptions([...byId.values()].sort((a, b) => b.score - a.score), best).selected) {
    t = performance.now();
    const q = [normalizeGame(best.game), best.name, best.collector_number ? `#${normalizeNumber(best.collector_number)}` : ""].filter(Boolean).join(" ");
    liveCalls++;
    const sports = SPORTS.has(category);
    const live = await searchProducts(sports, q).catch(() => []);
    // /api/products only accepts free-text q in the shared client. Filter its console before fetching prices.
    const eligible = live.filter(p => {
      const c = { name: String(p["product-name"] ?? ""), set: String(p["console-name"] ?? ""), number: productNumber(String(p["product-name"] ?? "")) };
      return belongsToGame(c.set, best.game) && matchLevel(c, best) !== "NONE";
    }).slice(0, MAX_CANDIDATES * 2);
    for (const p of eligible) {
      const id = Number(p.id);
      if (!Number.isFinite(id) || byId.has(id)) continue;
      let product = p;
      if (!Object.keys(normalizeLadder(p)).length) { liveCalls++; product = await fetchProductById(id, sports) ?? p; }
      const name = String(product["product-name"] ?? p["product-name"] ?? "");
      const c = { name, set: String(product["console-name"] ?? p["console-name"] ?? ""), number: productNumber(name) };
      if (matchLevel(c, best) === "NONE") continue;
      byId.set(id, { productId: id, ...c, ladder: normalizeLadder(product),
        url: `${sports ? "https://www.sportscardspro.com" : "https://www.pricecharting.com"}/game/${id}`,
        score: scoreSetName(c.set, best.set ?? "", best.set_code ?? null, best.language === "japanese"), from: "api" });
    }
    if ([...byId.values()].some(c => c.from === "api")) source = stored.length ? "catalog+api" : "api";
    mark("live_ms", t);
  }

  t = performance.now();
  const top = [...byId.values()].filter(c => matchLevel(c, best) !== "NONE")
    .sort((a, b) => b.score - a.score || a.productId - b.productId);
  const { options, selected: picked, level } = matchingOptions(top, best);
  const candidates = options.slice(0, MAX_CANDIDATES).map((c, i) => ({ ...c, rank: i + 1,
    parallel: finishOf(c.name), matchLevel: matchLevel(c, best) as "EXACT" | "PARTIAL",
    japanese: /japanese/i.test(`${c.name} ${c.set ?? ""}`) }));
  const selected = picked ? candidates.find(c => c.productId === picked.productId) ?? null : null;
  mark("rank_ms", t);
  return { category, candidates, selected, level, needsConfirmation: candidates.length > 0 && !selected, source, liveCalls };
}

/**
 * Lookup for a scanned photo. A raw card goes straight to lookupPrintedCard, unchanged.
 * A slab is looked up by its label first and by the card image second, and the label's finish picks the entry.
 */
export async function lookupScannedCard(
  card: PrintedCard & { slab?: SlabRead | null }, admin: any, mark: (step: string, since: number) => void = () => {},
): Promise<LookupResult & { reading: PrintedCard }> {
  const slab = card.slab ?? null;
  if (!slab) return { ...(await lookupPrintedCard(card, admin, mark)), reading: card };
  let reading: PrintedCard = labelReading(card, slab);
  let found = await lookupPrintedCard(reading, admin, mark);
  const byImage: PrintedCard = { ...card, variant: reading.variant };
  if (found.level === "NONE" && (byImage.name !== reading.name || (byImage.collector_number ?? "") !== (reading.collector_number ?? ""))) {
    const second = await lookupPrintedCard(byImage, admin, mark);
    if (second.level !== "NONE") { found = second; reading = byImage; }
  }
  let selected = found.selected;
  if (!selected && found.level === "EXACT") selected = pickSlabOption(found.candidates, slab);
  const candidates = found.candidates.map(c =>
    c.productId === selected?.productId ? { ...c, parallel: slabFinishLabel(c.parallel ?? finishOf(c.name), slab) } : c);
  selected = selected ? candidates.find(c => c.productId === selected!.productId) ?? null : null;
  return { ...found, candidates, selected, needsConfirmation: candidates.length > 0 && !selected, reading };
}
