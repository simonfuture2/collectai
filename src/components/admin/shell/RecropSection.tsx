import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cropToBox, findCorners, loadPhoto, toJpeg, upright } from "@/lib/cardCrop";

type Target = { path: string; side: "front" | "back"; label: string };
type Row = Target & { state: "waiting" | "working" | "done" | "skipped" | "failed"; note?: string; before?: string; after?: string };

const call = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("recrop-photo", { body });
  if (error || data?.error) {
    let message = typeof data?.error === "string" ? data.error : "Request failed";
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx) { try { const b = await ctx.clone().json(); if (typeof b?.error === "string") message = b.error; } catch { /* not JSON */ } }
    throw new Error(message);
  }
  return data;
};

const toBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** One-off tool: runs the scan screens' crop and upright steps on photos saved before they existed. */
export default function RecropSection() {
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<"find" | "run" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const find = async () => {
    setBusy("find"); setError(null);
    try {
      const data = await call({ action: "list", search: search.trim() || undefined });
      setRows(((data.targets ?? []) as Target[]).map(t => ({ ...t, state: "waiting" })));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  };

  const patch = (path: string, p: Partial<Row>) => setRows(prev => prev?.map(r => (r.path === path ? { ...r, ...p } : r)) ?? prev);

  const run = async () => {
    if (!rows) return;
    setBusy("run"); setError(null);
    for (const row of rows) {
      if (row.state === "done") continue;
      patch(row.path, { state: "working", note: undefined });
      try {
        const opened = await call({ action: "open", path: row.path, side: row.side });
        const photo = await (await fetch(opened.url)).blob();
        const still = await loadPhoto(photo);
        const card = (await findCorners(still)) ?? cropToBox(still, opened.box_2d);
        if (!card) { patch(row.path, { state: "skipped", note: "Edges not found – left as it is", before: opened.url }); continue; }
        const blob = await toJpeg(upright(card, Number(opened.rotation_needed) || 0));
        await call({ action: "save", path: row.path, image: await toBase64(blob) });
        patch(row.path, { state: "done", before: opened.url, after: URL.createObjectURL(blob) });
      } catch (e) { patch(row.path, { state: "failed", note: (e as Error).message }); }
    }
    setBusy(null);
  };

  const count = (s: Row["state"]) => rows?.filter(r => r.state === s).length ?? 0;
  const left = rows ? rows.length - count("done") : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Re-crop saved photos</CardTitle>
        <CardDescription>
          Crops photos taken on the scan screens down to just the card and turns them upright. The photo as it is today is
          kept beside it first, so nothing is lost. Photos whose edges can't be found are left as they are.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="recrop-search">Card name (leave empty for all)</Label>
            <Input id="recrop-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Corphish" className="w-64" />
          </div>
          <Button variant="outline" onClick={() => void find()} disabled={busy !== null}>
            {busy === "find" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Find photos
          </Button>
          {rows && rows.length > 0 && (
            <Button onClick={() => void run()} disabled={busy !== null || left === 0}>
              {busy === "run" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Re-crop {left} {left === 1 ? "photo" : "photos"}
            </Button>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {rows && (
          <p role="status" className="text-sm text-muted-foreground">
            {rows.length} found · {count("done")} re-cropped · {count("skipped")} left as they are · {count("failed")} failed
          </p>
        )}
        {rows && rows.length > 0 && (
          <ul className="divide-y rounded-md border">
            {rows.map(r => (
              <li key={r.path} className="flex items-center gap-3 p-2 text-sm">
                {r.before && <img src={r.before} alt="Before" className="h-20 w-16 rounded object-contain bg-muted" />}
                {r.after && <img src={r.after} alt="After" className="h-20 w-16 rounded object-contain bg-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.note ?? r.path.split("/").slice(1).join("/")}</p>
                </div>
                <span className={r.state === "failed" ? "text-destructive" : "text-muted-foreground"}>
                  {r.state === "working" ? "Working…" : r.state === "done" ? "Re-cropped" : r.state === "skipped" ? "Left as it is" : r.state === "failed" ? "Failed" : "Waiting"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
