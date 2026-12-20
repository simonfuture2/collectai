// Printed-fact matching shared by strict Price Check lookup and live option display.
export type MatchLevel = "EXACT" | "PARTIAL" | "NONE";
export type PrintedCard = { game?: string | null; name?: string | null; collector_number?: string | null; number?: string | null; set_total?: string | null; set_code?: string | null; set?: string | null; variant?: string | null; language?: string | null };
export type MatchCard = { name: string; number: string | null; set: string | null };
export const GAME_CATEGORIES: Record<string, string> = {
  pokemon: "pokemon-cards", magic: "magic-cards", yugioh: "yugioh-cards", "one piece": "onepiece-cards",
  lorcana: "lorcana-cards", "dragon ball": "dragon-ball-cards", baseball: "baseball-cards", basketball: "basketball-cards",
  football: "football-cards", hockey: "hockey-cards", soccer: "soccer-cards",
};
export const CONSOLE_PREFIXES: Record<string, string[]> = {
  pokemon: ["Pokemon"], magic: ["Magic"], yugioh: ["YuGiOh", "Yu-Gi-Oh"], "one piece": ["One Piece"],
  lorcana: ["Lorcana", "Disney Lorcana"], "dragon ball": ["Dragon Ball"],
  baseball: ["Baseball"], basketball: ["Basketball"], football: ["Football"], hockey: ["Hockey"], soccer: ["Soccer"],
};
export const normalizeText = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export function normalizeGame(v: unknown): string {
  const s = normalizeText(v);
  return ({ mtg: "magic", "magic the gathering": "magic", "yu gi oh": "yugioh", onepiece: "one piece", dragonball: "dragon ball", "disney lorcana": "lorcana" } as Record<string, string>)[s] ?? s;
}
export const normalizeNumber = (v: unknown) => String(v ?? "").split("/")[0].replace(/^#\s*/, "").trim().toLowerCase().replace(/^0+(?=\w)/, "");
export const productNumber = (name: string): string | null => name.match(/#\s*([\w-]+)/)?.[1] ?? null;
export const normalizedName = (name: unknown) => normalizeText(String(name ?? "").replace(/\[[^\]]*\]/g, " ").replace(/#\s*[\w/-]+/g, " ").replace(/\b1st edition\b/gi, " "));
export function belongsToGame(consoleName: unknown, game: unknown): boolean {
  const c = normalizeText(consoleName);
  return (CONSOLE_PREFIXES[normalizeGame(game)] ?? []).some(p => c === normalizeText(p) || c.startsWith(normalizeText(p) + " "));
}
export function matchLevel(c: MatchCard, r: PrintedCard): MatchLevel {
  if (!belongsToGame(c.set, r.game)) return "NONE";
  const name = normalizedName(r.name), num = normalizeNumber(r.collector_number ?? r.number);
  if (!name && !num) return "NONE";
  if (name && normalizedName(c.name) !== name) return "NONE";
  if (num && normalizeNumber(c.number) !== num) return "NONE";
  return name && num ? "EXACT" : "PARTIAL";
}
export function finishOf(name: string): string {
  const marker = name.match(/\[([^\]]+)\]/)?.[1];
  const s = normalizeText(marker);
  if (s === "reverse holo" || s === "reverse foil") return "Reverse Holo";
  if (["holo", "foil", "holofoil"].includes(s)) return "Holo";
  return marker?.trim() || "Normal";
}
export function desiredFinish(variant: unknown): string {
  const s = normalizeText(variant);
  return ({ normal: "Normal", holo: "Holo", foil: "Holo", "reverse holo": "Reverse Holo", "reverse foil": "Reverse Holo", "full art": "Full Art", "alt art": "Alt Art" } as Record<string,string>)[s] ?? (s ? s : "Normal");
}
export const samePrinting = (a: MatchCard, b: MatchCard) => normalizedName(a.name) === normalizedName(b.name) && normalizeNumber(a.number) === normalizeNumber(b.number) && normalizeText(a.set) === normalizeText(b.set);
export const MATCH_NONE_TEXT = "I couldn't find this card. Try again with better light.";

/** Finish selection never substitutes another finish; complete reads stay within one printing. */
export function matchingOptions<T extends MatchCard>(sorted: T[], reading: PrintedCard): { options: T[]; selected: T | null; level: MatchLevel } {
  const eligible = sorted.filter(c => matchLevel(c, reading) !== "NONE");
  const complete = !!normalizedName(reading.name) && !!normalizeNumber(reading.collector_number ?? reading.number);
  const anchor = eligible[0];
  const wanted = desiredFinish(reading.variant).toLowerCase();
  const options = (complete && anchor ? eligible.filter(c => samePrinting(c, anchor)) : eligible)
    .sort((a,b) => Number(finishOf(b.name).toLowerCase() === wanted) - Number(finishOf(a.name).toLowerCase() === wanted));
  const level = options.length ? matchLevel(options[0], reading) : "NONE";
  return { options, level, selected: level === "EXACT" ? options.find(c => finishOf(c.name).toLowerCase() === wanted) ?? null : null };
}
