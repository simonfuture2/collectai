import { useState } from "react";
import { Loader2, Plus, ExternalLink, Check, BookmarkPlus } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import PriceChartingAttribution from "@/components/PriceChartingAttribution";
import { finishOf, samePrinting, cardMoney, ungradedPrice } from "@/lib/priceLadder";
import { flagFor } from "@/lib/liveDetect";
import { buyOffer, readShopMode } from "@/lib/partnerShops";
import { ebaySoldUrl, selectedOf, slabPrice, tileFinish, type LiveTile, type ScanMode } from "./types";
import { DUPLICATE_SLAB_TEXT, SLAB_COMPANY_NAMES, certLine, noSalesText, slabBadge, slabLabelRead, slabSoldQuery, slabTitle } from "@/lib/slabLabel";

const PRICE_TILES: [string, string][] = [["ungraded", "Ungraded"], ["grade9", "PSA 9"], ["psa10", "PSA 10"], ["bgs10", "BGS 10"]];
const fmt = cardMoney;

export default function CardSheet({ tile, mode, onClose, onSelect, onSave, busy, notice }: {
  tile: LiveTile | null; mode: ScanMode; onClose: () => void;
  onSelect: (productId: number) => void; onSave: () => void;
  busy: boolean; notice?: { text: string; error: boolean } | null;
}) {
  const c = tile ? selectedOf(tile) : null;
  const others = tile?.candidates ?? [];
  const anchor = c ?? others[0];
  const finishUnknown = !!tile && !tile.printed?.variant;
  const numberText = (o: typeof anchor) => o ? `${o.number ?? ""}${tile?.printed?.collector_number && tile?.printed?.set_total && anchor && samePrinting(o, anchor) ? "/" + tile.printed.set_total : ""}` : "";
  const saved = !!tile?.savedCardId;
  const saveLabel = mode === "insight" ? "Save to Insights – free" : "Add to collection";
  const name = c?.name.replace(/\[[^\]]*\]/g, "").replace(/#\s*\S+/g, "").replace(/\s+/g, " ").trim();
  const flag = flagFor(tile?.language);
  const slab = tile?.slab ?? null;
  const graded = tile && slab ? slabPrice(tile, c) : null;
  // A slab's label decides the card, so the options only show when the label could not be read or nothing was chosen.
  const showOptions = others.length > 0 && (!slab || !c || !slabLabelRead(slab));

  return (
    <Drawer open={!!tile} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="max-h-[88vh]">
        <div className="mx-auto w-full max-w-md overflow-y-auto px-4 pb-6">
          {tile?.kind === "sealed" ? (
            <div className="pt-2">
              <DrawerTitle className="font-display text-lg">{tile.sealed?.name}</DrawerTitle>
              <p className="text-sm text-muted-foreground">{tile.sealed?.set}</p>
              <p className="mt-2 font-display text-3xl font-bold font-numeric">{fmt(tile.sealed?.price)}</p>
              <PriceChartingAttribution url={tile.sealed?.url} className="mt-1" linkClassName="min-h-12" />
              <h3 className="mt-4 text-sm font-semibold">Chase cards</h3>
              {tile.sealed?.chase.length ? (
                <ol className="mt-1 space-y-1">
                  {tile.sealed.chase.map(ch => (
                    <li key={ch.rank} className="flex justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                      <span className="truncate">{ch.rank}. {ch.name}</span><span className="font-numeric font-semibold">{fmt(ch.rawPrice)}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-muted-foreground">No chase list for this set yet.</p>}
              <a href={ebaySoldUrl(tile.sealed?.name ?? "")} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-12 items-center gap-1 text-sm text-primary">
                See sold listings <ExternalLink className="h-3.5 w-3.5" /></a>
            </div>
          ) : tile && (
            <>
              <div className="flex gap-3 pt-2">
                <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {tile.preview && <img src={tile.preview} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0">
                  <DrawerTitle className="font-display text-lg leading-tight">{c ? `${name}${c.number ? ` #${c.number}` : ""}` : tile.needsConfirmation ? "Which one is yours?" : "No match"}</DrawerTitle>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    {slab && <span data-testid="grade-badge" className="rounded-full bg-primary px-2 py-0.5 font-semibold text-primary-foreground">{slabBadge(slab)}</span>}
                    {c && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-primary">{tileFinish(tile, c)}</span>}
                    {flag && <span>{flag} {tile.language}</span>}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{c?.set}</p>
                  {slab && <p className="mt-1 text-sm font-medium" data-testid="slab-cert">{certLine(slab) || "Cert number not read"}</p>}
                  {saved && <p className="mt-1 inline-flex items-center gap-1 text-xs text-primary"><Check className="h-3.5 w-3.5" />Saved</p>}
                </div>
              </div>

              {showOptions && (
                <>
                  <h3 className="mt-5 text-sm font-semibold">{tile.needsConfirmation ? "Choose your card and finish" : "Is this the right card?"}</h3>
                  {finishUnknown && <p className="mt-1 text-sm text-muted-foreground">Is your card shiny all over, or just the background?</p>}
                  <div className="mt-2 flex gap-2 overflow-x-auto snap-x pb-1">
                    {others.map(o => (
                      <button key={o.productId} type="button" disabled={busy} onClick={() => onSelect(o.productId)}
                        className="snap-start min-h-14 w-32 shrink-0 rounded-xl border border-border p-2 text-left">
                        <span className="mb-1 inline-block rounded-full bg-primary/15 px-2 py-0.5 text-[10px] text-primary">{c && o.productId === c.productId ? tileFinish(tile, o) : finishOf(o.name)}</span>
                        <p className="line-clamp-2 text-xs font-semibold leading-tight">{o.name}</p>
                        <p className="text-[10px] leading-snug text-muted-foreground">{numberText(o) ? `${numberText(o)} · ` : ""}{o.set}</p>
                        {!tile.needsConfirmation && <p className="font-numeric text-sm font-bold">{fmt(slab ? (slab.rung ? o.ladder?.[slab.rung] : null) : ungradedPrice(o.ladder))}</p>}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {c ? (
                <>
                  {slab ? (
                    <div className="mt-4" data-testid="slab-info">
                      <div className="rounded-xl gradient-primary px-4 py-3 text-primary-foreground" data-testid="graded-value">
                        <p className="text-xs opacity-90">Graded value · {slabTitle(slab)}</p>
                        {graded != null
                          ? <p className="font-numeric text-3xl font-bold">{fmt(graded)}</p>
                          : <p className="text-lg font-bold">{noSalesText(slab)}</p>}
                      </div>
                      {graded == null && (
                        <a href={ebaySoldUrl(slabSoldQuery(name ?? "", c.number, slab))} target="_blank" rel="noreferrer"
                          className="mt-1 inline-flex min-h-12 items-center gap-1 text-sm text-primary">See sold listings <ExternalLink className="h-3.5 w-3.5" /></a>
                      )}
                      {slab.duplicate_card_id && <p role="status" className="mt-2 text-xs font-semibold text-primary">{DUPLICATE_SLAB_TEXT}</p>}
                      {slab.verify_url && SLAB_COMPANY_NAMES[slab.company] && !slab.psa?.checked && (
                        <a href={slab.verify_url} target="_blank" rel="noreferrer" className="mt-1 flex min-h-12 items-center gap-1 text-sm text-primary">
                          Verify on {SLAB_COMPANY_NAMES[slab.company]} <ExternalLink className="h-3.5 w-3.5" /></a>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-4 gap-1.5">
                      {PRICE_TILES.filter(([k]) => Number(c.ladder?.[k]) > 0).map(([k, l]) => (
                        <div key={k} className={`rounded-xl px-1 py-2 text-center ${k === "ungraded" ? "gradient-primary text-primary-foreground" : "bg-muted"}`}>
                          <p className="text-[10px] opacity-80">{l}</p>
                          <p className="font-numeric text-sm font-bold">{fmt(c.ladder?.[k])}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <PriceChartingAttribution productId={c.productId} url={c.url} className="mt-2" linkClassName="min-h-12" />
                  <ShopOffer value={slab ? Number(graded) : Number(c.ladder?.ungraded)} />
                </>
              ) : <p className="mt-4 text-sm text-muted-foreground">Pick the card and finish that match yours. Prices appear after you choose.</p>}

              <div className="mt-5 space-y-2">
                {notice && (
                  <p role={notice.error ? "alert" : "status"} data-testid="sheet-notice"
                    className={`rounded-xl px-3 py-3 text-center text-sm font-semibold ${notice.error ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"}`}>{notice.text}</p>
                )}
                {c && (
                  <Button className="h-14 w-full gradient-primary text-base" disabled={saved || busy} onClick={onSave}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : mode === "insight" ? <BookmarkPlus className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                    {saved ? "Saved" : saveLabel}
                  </Button>
                )}
                {!(slab && c && graded == null) && (
                  <a href={ebaySoldUrl(c ? (slab ? slabSoldQuery(name ?? "", c.number, slab) : `${name} ${c.number ?? ""} ${c.set ?? ""}`) : "")} target="_blank" rel="noreferrer"
                    className="flex min-h-12 items-center justify-center gap-1 text-sm text-primary">See sold listings <ExternalLink className="h-3.5 w-3.5" /></a>
                )}
              </div>
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** Shop mode: suggested buy offer as a % of the ungraded market value (editable per check). */
function ShopOffer({ value }: { value: number }) {
  const shop = readShopMode();
  const [pct, setPct] = useState(shop?.pct ?? 60);
  if (!shop) return null;
  const offer = buyOffer(value, pct);
  return (
    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2">
      <div>
        <p className="text-xs text-muted-foreground">Buy offer · {shop.shopName}</p>
        <p className="font-numeric text-xl font-bold">{offer != null ? `$${offer.toFixed(2)}` : "—"}</p>
      </div>
      <label className="flex items-center gap-1 text-sm">
        <input type="number" min={1} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="Buy offer percent"
          className="h-12 w-16 rounded-md border border-border bg-background px-2 text-right" />%
      </label>
    </div>
  );
}
