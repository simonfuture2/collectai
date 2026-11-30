import { useEffect, useMemo, useState } from "react";
import { Camera, Check, Loader2, RefreshCw, Upload, ArrowLeftRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { canAddPairs, captureStep, pairPhotos, swapPair, type PhotoPair } from "@/lib/captureFlow";

interface Props {
  busy: boolean;
  onSubmit: (cards: { front: File; back: File }[]) => Promise<void>;
  onUseClassic: () => void;
  onPickOther: (t: "slab" | "sealed") => void;
}

const usePreview = (f: File | null) => {
  const url = useMemo(() => (f ? URL.createObjectURL(f) : null), [f]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
};

function Thumb({ file, label }: { file: File | null; label: string }) {
  const url = usePreview(file);
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-muted">
      {url ? <img src={url} alt={`${label} of card`} className="h-full w-full object-cover" /> : null}
      <span className="absolute left-2 top-2 rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">{label}</span>
    </div>
  );
}

/** A label wrapping a hidden camera input, so the tap opens the camera directly (works on iPhone). */
function Shutter({ onFile, children, className, capture = true, multiple = false, onFiles }: {
  onFile?: (f: File) => void; onFiles?: (f: File[]) => void; children: React.ReactNode; className?: string; capture?: boolean; multiple?: boolean;
}) {
  return (
    <label className={cn("cursor-pointer", className)}>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        multiple={multiple}
        {...(capture ? { capture: "environment" as const } : {})}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files.length) return;
          if (onFiles) onFiles(files); else onFile?.(files[0]);
        }}
      />
      {children}
    </label>
  );
}

export default function CollectionCapture({ busy, onSubmit, onUseClassic, onPickOther }: Props) {
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [pairs, setPairs] = useState<PhotoPair<File>[] | null>(null);
  const step = captureStep(front, back);
  const frontUrl = usePreview(front);

  if (busy) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-semibold">Adding to your collection…</p>
        <p className="text-sm text-muted-foreground">Uploading your photos. This takes a few seconds.</p>
      </div>
    );
  }

  // Several uploaded photos, paired in order.
  if (pairs) {
    const ready = canAddPairs(pairs);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Check your cards</h2>
          <button type="button" onClick={() => setPairs(null)} className="text-sm text-muted-foreground hover:text-foreground">Cancel</button>
        </div>
        <p className="text-sm text-muted-foreground">Photos are paired in order: front, then back. Swap any card that's the wrong way round.</p>
        <div className="space-y-3">
          {pairs.map((p, i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">Card {i + 1}</span>
                <div className="flex gap-1">
                  {p.back && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => setPairs(swapPair(pairs, i))}>
                      <ArrowLeftRight className="mr-1 h-4 w-4" /> Swap
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" aria-label={`Remove card ${i + 1}`} onClick={() => {
                    const next = pairs.filter((_, j) => j !== i);
                    setPairs(next.length ? next : null);
                  }}><X className="h-4 w-4" /></Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Thumb file={p.front} label="Front" />
                {p.back ? <Thumb file={p.back} label="Back" /> : (
                  <Shutter onFile={(f) => setPairs(pairs.map((o, j) => (j === i ? { ...o, back: f } : o)))}
                    className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/50 text-center text-sm font-semibold text-primary">
                    <Camera className="h-6 w-6" /> Add the back
                  </Shutter>
                )}
              </div>
            </div>
          ))}
        </div>
        <Button size="lg" className="w-full gradient-primary text-white" disabled={!ready}
          onClick={() => void onSubmit(pairs.map((p) => ({ front: p.front, back: p.back! })))}>
          <Check className="mr-2 h-5 w-5" /> Add {pairs.length} {pairs.length === 1 ? "card" : "cards"} to collection
        </Button>
        {!ready && <p className="text-center text-xs text-muted-foreground">Every card needs a back photo.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-3 gap-2 text-center text-xs font-semibold" aria-label="Steps">
        {(["front", "back", "review"] as const).map((s, i) => (
          <li key={s} className={cn("rounded-full py-1.5", step === s ? "gradient-primary text-white" : "bg-muted text-muted-foreground")}>
            {i + 1}. {s === "front" ? "Front" : s === "back" ? "Back" : "Check"}
          </li>
        ))}
      </ol>

      {step !== "review" ? (
        <>
          <Shutter
            onFile={(f) => (step === "front" ? setFront(f) : setBack(f))}
            className="relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-6 text-center"
          >
            {step === "back" && frontUrl && (
              <img src={frontUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-15" />
            )}
            <span className="relative flex h-20 w-20 items-center justify-center rounded-full gradient-primary text-white shadow-lg">
              <Camera className="h-9 w-9" />
            </span>
            <span className="relative">
              <span className="block font-display text-xl font-bold">
                {step === "front" ? "Take a photo of the front" : "Flip the card over"}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {step === "front" ? "Lay it flat in good light, card filling the frame." : "Now take a photo of the back."}
              </span>
            </span>
          </Shutter>
          {step === "back" && (
            <button type="button" onClick={() => setFront(null)} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">
              Retake the front
            </button>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {([["Front", front, setFront], ["Back", back, setBack]] as const).map(([label, file, set]) => (
              <div key={label} className="space-y-2">
                <Thumb file={file} label={label} />
                <Shutter onFile={(f) => set(f)} className="flex items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-medium text-muted-foreground hover:bg-muted">
                  <RefreshCw className="h-3.5 w-3.5" /> Retake {label.toLowerCase()}
                </Shutter>
              </div>
            ))}
          </div>
          <Button size="lg" className="w-full gradient-primary text-white" onClick={() => void onSubmit([{ front: front!, back: back! }])}>
            <Check className="mr-2 h-5 w-5" /> Add to collection
          </Button>
        </>
      )}

      <div className="space-y-2 border-t border-border pt-4 text-center">
        <Shutter capture={false} multiple onFiles={(files) => setPairs(pairPhotos(files))}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          <Upload className="h-4 w-4" /> Upload photos instead (several cards at once)
        </Shutter>
        <p className="text-xs text-muted-foreground">
          Scanning a <button type="button" className="underline" onClick={() => onPickOther("slab")}>graded slab</button> or{" "}
          <button type="button" className="underline" onClick={() => onPickOther("sealed")}>sealed product</button>?{" "}
          <button type="button" className="underline" onClick={onUseClassic}>Show all options</button>
        </p>
      </div>
    </div>
  );
}
