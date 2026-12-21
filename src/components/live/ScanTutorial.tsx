import { useEffect, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowRight, Award, Camera, Check, Hand, Repeat, Search, Sun, Tag } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { BACK_LABEL, HIDE_LABEL, SKIP_LABEL, TUTORIALS, tutorialButtons, type TutorialMode, type TutorialPicture } from "@/lib/scanTutorial";

const MiniCard = ({ back = false, className = "" }: { back?: boolean; className?: string }) => (
  <div className={`flex aspect-[63/88] flex-col items-center justify-center gap-1 rounded-lg border-2 border-primary bg-background p-1.5 ${className}`}>
    {back ? <div className="h-1/2 w-1/2 rounded-full border-4 border-primary/50" /> : (
      <>
        <div className="h-1/2 w-full rounded bg-primary/25" />
        <div className="h-1.5 w-3/4 rounded-full bg-primary/40" />
        <div className="h-1.5 w-1/2 rounded-full bg-primary/40" />
      </>
    )}
  </div>
);

const Corner = ({ className }: { className: string }) => <span className={`absolute h-6 w-6 border-primary ${className}`} />;

/** Simple pictures built from the app's own shapes, one per card. */
const PICTURES: Record<TutorialPicture, ReactNode> = {
  frame: (
    <div className="relative flex h-full aspect-[63/88] items-center justify-center p-3">
      <Corner className="left-0 top-0 rounded-tl-lg border-l-4 border-t-4" /><Corner className="right-0 top-0 rounded-tr-lg border-r-4 border-t-4" />
      <Corner className="bottom-0 left-0 rounded-bl-lg border-b-4 border-l-4" /><Corner className="bottom-0 right-0 rounded-br-lg border-b-4 border-r-4" />
      <MiniCard className="h-full" />
    </div>
  ),
  shutter: (
    <div className="relative flex h-full items-center justify-center">
      <div className="flex h-4/5 aspect-square items-center justify-center rounded-full border-4 border-primary"><div className="h-4/5 w-4/5 rounded-full gradient-primary" /></div>
      <Hand className="absolute -bottom-1 right-[-1.5rem] h-12 w-12 text-foreground" />
    </div>
  ),
  price: (
    <div className="flex h-full items-center gap-4">
      <MiniCard className="h-full" />
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 rounded-full gradient-primary px-4 py-2 text-xl font-bold text-white"><Tag className="h-5 w-5" /> $12.50</div>
        <div className="flex items-center gap-2 rounded-full border-2 border-primary px-3 py-1.5"><Check className="h-5 w-5 text-primary" /><span className="h-2 w-14 rounded-full bg-primary/40" /></div>
        <div className="flex items-center gap-2 rounded-full border-2 border-border px-3 py-1.5"><span className="h-5 w-5" /><span className="h-2 w-14 rounded-full bg-muted-foreground/30" /></div>
      </div>
    </div>
  ),
  tray: (
    <div className="flex h-3/5 items-center gap-2">
      {[0, 1, 2, 3, 4].map(i => <MiniCard key={i} className="h-full" />)}
      <div className="ml-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-full gradient-primary text-white"><ArrowRight className="h-6 w-6" /></div>
    </div>
  ),
  table: (
    <div className="flex h-full flex-col items-center justify-end">
      <Sun className="mb-2 h-12 w-12 text-primary" />
      <MiniCard className="h-1/2" />
      <div className="mt-1 h-2 w-48 rounded-full bg-foreground/70" />
    </div>
  ),
  front: (
    <div className="flex h-full items-center gap-5">
      <MiniCard className="h-full" />
      <Camera className="h-16 w-16 text-primary" />
    </div>
  ),
  flip: (
    <div className="flex h-full items-center gap-4">
      <MiniCard className="h-4/5 opacity-50" />
      <Repeat className="h-12 w-12 text-primary" />
      <MiniCard back className="h-full" />
    </div>
  ),
  grade: (
    <div className="flex h-full items-center gap-4">
      <div className="relative h-full">
        <MiniCard className="h-full" />
        <Search className="absolute -bottom-2 -right-4 h-12 w-12 text-foreground" />
      </div>
      <Award className="ml-4 h-16 w-16 text-primary" />
    </div>
  ),
};

type Props = {
  mode: TutorialMode;
  open: boolean;
  onClose: () => void;
  hidden: boolean;
  onHidden: (hidden: boolean) => void;
  onMoreTips: () => void;
};

/** Full-screen, swipeable how-to shown over a scan screen. */
export default function ScanTutorial({ mode, open, onClose, hidden, onHidden, onMoreTips }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/80" />
        <Dialog.Content aria-describedby={undefined} data-testid="scan-tutorial"
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 focus:outline-none sm:p-6"
          style={{ paddingTop: "max(0.75rem, var(--sat))", paddingBottom: "max(0.75rem, var(--sab))", paddingLeft: "max(0.75rem, var(--sal))", paddingRight: "max(0.75rem, var(--sar))" }}
          onPointerDownOutside={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()}>
          <Slides mode={mode} onClose={onClose} hidden={hidden} onHidden={onHidden} onMoreTips={onMoreTips} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Slides({ mode, onClose, hidden, onHidden, onMoreTips }: Omit<Props, "open">) {
  const { title, cards } = TUTORIALS[mode];
  const [emblaRef, embla] = useEmblaCarousel({ loop: false });
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setIndex(embla.selectedScrollSnap());
    embla.on("select", onSelect);
    return () => { embla.off("select", onSelect); };
  }, [embla]);
  const { back, next } = tutorialButtons(index, cards.length);
  const last = index >= cards.length - 1;

  return (
    <div className="flex max-h-full w-full max-w-xl flex-col overflow-y-auto rounded-3xl bg-background text-foreground shadow-2xl landscape:max-w-4xl">
      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4">
        <Dialog.Title className="font-display text-base font-semibold text-muted-foreground">{title}</Dialog.Title>
        <button type="button" onClick={onClose} className="min-h-12 rounded-full px-4 text-base font-semibold text-muted-foreground hover:bg-muted">{SKIP_LABEL}</button>
      </div>

      <div ref={emblaRef} className="shrink-0 overflow-hidden">
        <div className="flex">
          {cards.map((c, i) => (
            <div key={c.picture} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${cards.length}`} aria-hidden={i !== index}
              className="flex min-w-0 shrink-0 grow-0 basis-full flex-col items-center gap-5 px-6 py-4 landscape:flex-row landscape:gap-8 landscape:px-8">
              <div className="flex h-44 w-full shrink-0 items-center justify-center rounded-2xl bg-muted p-5 sm:h-56 landscape:h-40 landscape:w-2/5 landscape:lg:h-56" aria-hidden>
                {PICTURES[c.picture]}
              </div>
              <p className="text-center font-display text-2xl font-bold leading-snug sm:text-3xl landscape:flex-1 landscape:text-left">{c.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 justify-center gap-2 py-2" aria-hidden>
        {cards.map((c, i) => <span key={c.picture} className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-2.5 bg-muted-foreground/30"}`} />)}
      </div>

      <div className="flex shrink-0 flex-col gap-3 px-5 pb-5 pt-2 landscape:flex-row landscape:items-center">
        <div className="flex flex-1 items-center justify-between gap-3">
          <label className="flex min-h-12 items-center gap-3 text-base font-medium">
            <Switch checked={hidden} onCheckedChange={onHidden} aria-label={HIDE_LABEL} />
            <span>{HIDE_LABEL}</span>
          </label>
          <button type="button" onClick={onMoreTips} className="min-h-12 px-2 text-base font-semibold text-primary underline underline-offset-4">More tips</button>
        </div>
        <div className="flex gap-3 landscape:w-80">
          {back && (
            <button type="button" onClick={() => embla?.scrollPrev()} className="min-h-14 flex-1 rounded-2xl border-2 border-border px-5 text-lg font-semibold">{BACK_LABEL}</button>
          )}
          <button type="button" onClick={() => (last ? onClose() : embla?.scrollNext())} className="min-h-14 flex-[2] rounded-2xl gradient-primary px-5 text-lg font-semibold text-white">{next}</button>
        </div>
      </div>
    </div>
  );
}
