// Rules for the automatic weekly "What's new in TCG" posts. Prices are in cents (PriceCharting).

export interface PricePoint { id: number; name: string; set: string; cents: number }
export interface Mover extends PricePoint { prevCents: number; pct: number }

export const MIN_MOVER_CENTS = 1000; // ignore cards under $10 (noise)
export const MIN_MOVER_PCT = 10;     // at least a 10% change week over week
export const MIN_CHASE_CARDS = 5;    // a post needs at least this many priced chase cards

const SEALED = /\b(booster|box|pack|bundle|tin|collection|deck|case|elite trainer|etb|blister|sealed|display|binder|sleeve)\b/i;
/** Single cards only; sealed products are not "chase cards". */
export const isSingleCard = (name: string) => !SEALED.test(name);

/** Monday (UTC) of the week a date falls in, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}

export const postSlug = (game: string, week: string) => `${game}-market-week-of-${week}`;

/** Risers and fallers between last week's snapshot and now. Only cards in both, above the floor and threshold. */
export function movers(prev: PricePoint[], curr: PricePoint[], limit = 5): { risers: Mover[]; fallers: Mover[] } {
  const before = new Map(prev.map((p) => [p.id, p.cents]));
  const all: Mover[] = [];
  for (const c of curr) {
    const p = before.get(c.id);
    if (!p || Math.max(p, c.cents) < MIN_MOVER_CENTS) continue;
    const pct = Math.round(((c.cents - p) / p) * 1000) / 10;
    if (Math.abs(pct) >= MIN_MOVER_PCT) all.push({ ...c, prevCents: p, pct });
  }
  return {
    risers: all.filter((m) => m.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, limit),
    fallers: all.filter((m) => m.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, limit),
  };
}

/** Enough data to publish: a real chase list. Otherwise no post that week. */
export const enoughData = (chase: PricePoint[]) => chase.length >= MIN_CHASE_CARDS;

export const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
