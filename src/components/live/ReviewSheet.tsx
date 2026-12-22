import { useEffect, useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ungradedPrice } from "@/lib/priceLadder";
import { slabTitle } from "@/lib/slabLabel";
import { selectedOf, slabPrice, type LiveTile } from "./types";
import { tileValue } from "./ResultsStrip";

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ReviewSheet({ open, onOpenChange, tiles, onAdd, onClear }: {
  open: boolean; onOpenChange: (o: boolean) => void; tiles: LiveTile[];
  onAdd?: (ids: string[]) => void;
  onClear: () => void;
}) {
  const eligible = tiles.filter(t => t.kind === "card" && t.status === "done" && !t.savedCardId && selectedOf(t));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => { if (open) setPicked(new Set()); }, [open]);

  const ids = eligible.filter(t => picked.has(t.id)).map(t => t.id);
  const total = tiles.filter(t => t.kind === "sealed" || picked.has(t.id)).reduce((s, t) => s + tileValue(t), 0);
  const toggle = (id: string) => setPicked(p => {
    const next = new Set(p);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[90vh]">
        <div className="mx-auto flex w-full max-w-md flex-col overflow-hidden px-4 pb-6">
          <div className="flex items-baseline justify-between pt-2">
            <DrawerTitle className="font-display text-lg">Review {tiles.length} scans</DrawerTitle>
            <span className="font-display text-xl font-bold font-numeric">{money(total)}</span>
          </div>
          <div className="mt-2 flex justify-end">
            <button type="button" className="min-h-12 px-3 text-sm font-medium text-primary underline disabled:opacity-40" disabled={!eligible.length}
              onClick={() => setPicked(new Set(eligible.map(t => t.id)))}>Select all</button>
          </div>
          <ul className="mt-1 flex-1 space-y-1.5 overflow-y-auto">
            {tiles.map(t => {
              const c = selectedOf(t);
              const can = eligible.some(x => x.id === t.id);
              return (
                <li key={t.id} onClick={() => can && toggle(t.id)}
                  className={`flex min-h-14 items-center gap-3 rounded-xl bg-muted px-3 py-2 ${can ? "cursor-pointer" : ""}`}>
                  <Checkbox checked={can && picked.has(t.id)} disabled={!can} aria-label={`Select ${c?.name ?? "scan"}`}
                    onClick={(e) => e.stopPropagation()} onCheckedChange={() => toggle(t.id)} />
                  <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-background">{t.preview && <img src={t.preview} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.kind === "sealed" ? t.sealed?.name : c?.name ?? "No match"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.slab && <span data-testid="grade-badge" className="mr-1.5 rounded bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground">{slabTitle(t.slab)}</span>}
                      {t.savedCardId ? "Saved" : t.kind === "sealed" ? "Sealed · view only" : c?.set}
                    </p>
                  </div>
                  <span className="font-numeric text-sm font-semibold">{t.kind === "sealed" ? (t.sealed?.price != null ? money(t.sealed.price) : "—") : t.slab ? (slabPrice(t, c) != null ? money(slabPrice(t, c)!) : "—") : ungradedPrice(c?.ladder) != null ? money(ungradedPrice(c?.ladder)!) : "—"}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 space-y-2">
            <Button className="h-14 w-full gradient-primary text-base" disabled={!ids.length || !onAdd} onClick={() => onAdd?.(ids)}>
              {ids.length ? `Add ${ids.length} card${ids.length === 1 ? "" : "s"}` : "Pick the cards to add"}
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" className="h-12 flex-1" onClick={() => onOpenChange(false)}>Keep scanning</Button>
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="ghost" className="h-12 flex-1 text-destructive">Clear</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove all your scans?</AlertDialogTitle>
                    <AlertDialogDescription>This clears the tray. Cards already saved to your collection are not affected.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="h-12">Keep scans</AlertDialogCancel>
                    <AlertDialogAction className="h-12" onClick={onClear}>Remove all</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
