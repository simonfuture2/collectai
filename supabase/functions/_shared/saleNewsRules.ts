// Rules for "Sale news" blog posts built from auction-house announcements (e.g. Goldin).
// Every fact must appear word for word in the cited source text; nothing is guessed.

export const DAILY_SALE_POST_CAP = 3;

export interface SaleFacts {
  cardName: string;
  priceText: string; // exactly as written in the source, e.g. "$2.4 million"
  year?: string | null;
  grade?: string | null;
  saleDate?: string | null;
  game?: string | null;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

const TCG = [/pok[eé]mon/i, /\bone piece\b/i, /magic: the gathering|\bmtg\b/i, /yu-?gi-?oh/i, /\blorcana\b/i];
const GAME_KEYS = ["pokemon", "onepiece", "magic", "yugioh", "lorcana"];

/** Which TCG the text is about, or null for sports, comics and everything else. */
export function tcgGame(text: string): string | null {
  const i = TCG.findIndex((r) => r.test(text));
  return i === -1 ? null : GAME_KEYS[i];
}

/** "$2.4 million" → 240000000 cents; "$420,000" → 42000000; null if unreadable. */
export function priceCents(priceText: string): number | null {
  const m = priceText.replace(/,/g, "").match(/\$\s*([\d.]+)\s*(million|m|thousand|k)?\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!isFinite(n) || n <= 0) return null;
  const mult = /^m/i.test(m[2] ?? "") ? 1e6 : /^(k|t)/i.test(m[2] ?? "") ? 1e3 : 1;
  return Math.round(n * mult * 100);
}

const appears = (needle: string, hay: string) => norm(hay).includes(norm(needle));

/** True only when the source states every fact we would publish. */
export function verifySale(f: SaleFacts, source: string): { ok: boolean; reason?: string } {
  if (!f.cardName || f.cardName.trim().length < 4) return { ok: false, reason: "no card name" };
  if (!f.priceText || priceCents(f.priceText) == null) return { ok: false, reason: "no price" };
  if (!appears(f.priceText, source)) return { ok: false, reason: "price not in source" };
  if (!appears(f.cardName, source)) return { ok: false, reason: "card name not in source" };
  if (f.year && !appears(f.year, source)) return { ok: false, reason: "year not in source" };
  if (f.grade && !appears(f.grade, source)) return { ok: false, reason: "grade not in source" };
  if (!tcgGame(`${f.cardName} ${source}`)) return { ok: false, reason: "not a TCG sale" };
  return { ok: true };
}

/** Stable id so the same announcement is only used once, across sources. */
export function saleSourceId(f: Pick<SaleFacts, "cardName" | "priceText">): string {
  return `sale:${norm(f.cardName).replace(/[^a-z0-9]+/g, "-")}:${priceCents(f.priceText)}`;
}

export const underDailyCap = (postedToday: number) => postedToday < DAILY_SALE_POST_CAP;

export function saleSlug(f: Pick<SaleFacts, "cardName">, date: string): string {
  return `sale-${norm(f.cardName).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}-${date}`;
}

/** News-search results must name a sale date in this year (or late last year in January); old "all-time" lists are skipped. */
export function isRecentSale(saleDate: string | null | undefined, now: Date): boolean {
  if (!saleDate) return false;
  const years = (saleDate.match(/\b(19|20)\d{2}\b/g) ?? []).map(Number);
  const y = now.getUTCFullYear();
  if (!years.length) return /\b(today|yesterday|this week|last week|recently)\b/i.test(saleDate);
  return Math.max(...years) === y || (now.getUTCMonth() === 0 && Math.max(...years) === y - 1);
}

/** Only announcements that come from Goldin, directly or as reported by a news site. */
export const mentionsGoldin = (text: string) => /\bgoldin\b/i.test(text);

/** Shortcode of an Instagram post/reel link, or null when the link isn't one. */
export function instagramShortcode(url: string): string | null {
  const m = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reel)\/([\w-]{5,})/i.exec(url.trim());
  return m ? m[1] : null;
}
