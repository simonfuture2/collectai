import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { ungradedPrice } from "@/lib/priceLadder";
import { slabTitle } from "@/lib/slabLabel";
import { flagFor } from "@/lib/liveDetect";
import { TRAY_LIMIT } from "@/lib/priceSession";
import { selectedOf, type LiveTile, slabPrice, tileFinish } from "./types";

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function useCountUp(target: number) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now(), a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 500);
      const cur = a + (target - a) * (1 - (1 - k) ** 3);
      setV(cur);
      if (k < 1) raf = requestAnimationFrame(step); else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = target; };
  }, [target]);
  return v;
}

export const tileValue = (t: LiveTile) =>
  t.kind === "sealed" ? t.sealed?.price ?? 0 : t.slab ? slabPrice(t, selectedOf(t)) ?? 0 : ungradedPrice(selectedOf(t)?.ladder) ?? 0;

/** The tray. `vertical` stacks the cards in a column (landscape); otherwise they sit in a row. */
export default function ResultsStrip({ tiles, onOpen, onRemove, vertical = false }: {
  tiles: LiveTile[]; onOpen: (t: LiveTile) => void; onRemove: (t: LiveTile) => void; vertical?: boolean;
}) {
  const total = tiles.reduce((s, t) => s + tileValue(t), 0);
  const shown = useCountUp(total);
  return (
    <div data-testid="scan-tray" className={`cam-glass rounded-2xl px-3 pt-2 pb-2.5 ${vertical ? "flex max-h-full flex-col" : ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs cam-muted">{tiles.length} of {TRAY_LIMIT} saved</span>
        <span className="font-display text-lg font-bold font-numeric" aria-live="polite">{money(shown)}</span>
      </div>
      {tiles.length === 0 ? (
        <p className={`flex items-center justify-center text-center text-xs cam-muted ${vertical ? "py-3" : "min-h-[6.5rem]"}`}>Scanned cards appear here</p>
      ) : (
        <div className={`mt-1.5 flex gap-2 pb-0.5 pt-1 ${vertical ? "min-h-0 flex-col overflow-y-auto pr-1" : "min-h-[6.125rem] snap-x snap-mandatory items-start overflow-x-auto"}`} style={{ scrollbarWidth: "none" }}>
          {tiles.map((t) => <Tile key={t.id} t={t} wide={vertical} onOpen={onOpen} onRemove={onRemove} />)}
        </div>
      )}
    </div>
  );
}

function Tile({ t, wide, onOpen, onRemove }: { t: LiveTile; wide: boolean; onOpen: (t: LiveTile) => void; onRemove: (t: LiveTile) => void }) {
  const c = selectedOf(t);
  const raw = ungradedPrice(c?.ladder);
  const finish = c ? tileFinish(t, c) : null;
  const graded = t.slab ? slabPrice(t, c) : null;
  const flag = flagFor(t.language);
  const name = t.kind === "sealed" ? t.sealed?.name : c?.name.replace(/\[[^\]]*\]/g, "").replace(/#\s*\S+/g, "").replace(/\s+/g, " ").trim();
  return (
    <div className={`relative shrink-0 snap-start ${wide ? "w-full" : "w-[11rem]"}`}>
      <button type="button" onClick={() => onOpen(t)} disabled={t.status === "checking"}
        className="flex w-full gap-2 rounded-xl bg-[hsl(var(--cam-fg)/0.08)] p-1.5 text-left">
        <div className="h-[4.6rem] w-[3.3rem] shrink-0 overflow-hidden rounded-md bg-[hsl(var(--cam-fg)/0.1)]">
          {t.preview && <img src={t.preview} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1 pr-9">
          {t.status === "checking" ? (
            <p className="pt-3 text-[11px] leading-tight cam-muted">Looking up…</p>
          ) : t.status === "nomatch" ? (
            <p className="text-[11px] leading-tight">No match – tap to see options</p>
          ) : (
            <>
              <p className={`text-[11px] font-semibold leading-tight ${wide ? "line-clamp-2" : "truncate"}`}>{name}{c?.number && t.kind === "card" ? ` #${c.number}` : ""}</p>
              <div className="flex items-center gap-1">
                {t.slab && <span data-testid="grade-badge" className="shrink-0 rounded bg-primary px-1 text-[9px] font-semibold text-primary-foreground">{slabTitle(t.slab)}</span>}
                {finish && <span className="truncate rounded bg-primary/30 px-1 text-[9px]">{finish}</span>}
                {flag && <span className="text-[10px]">{flag}</span>}
              </div>
              <p className="truncate text-[10px] cam-muted">{t.kind === "sealed" ? t.sealed?.set : c?.set}</p>
              <p className="font-numeric text-sm font-bold leading-tight">
                {t.kind === "sealed" ? (t.sealed?.price != null ? money(t.sealed.price) : "—") : t.slab ? `Graded ${graded != null ? money(graded) : "—"}` : raw != null ? `Raw ${money(raw)}` : "Raw —"}
              </p>
              {t.kind === "card" && t.candidates.length > 1 && <p className="text-[9px] cam-muted">+{t.candidates.length - 1} matches</p>}
            </>
          )}
        </div>
      </button>
      {t.savedCardId && <span className="absolute left-1 top-1 rounded-full cam-ok-bg p-0.5"><Check className="h-2.5 w-2.5" /></span>}
      {t.status !== "checking" && (
        <button type="button" aria-label={`Remove ${name || "scan"}`} onClick={() => onRemove(t)}
          className="absolute -right-1 -top-1 flex h-12 w-12 items-center justify-center rounded-full cam-glass"><X className="h-5 w-5" /></button>
      )}
    </div>
  );
}
