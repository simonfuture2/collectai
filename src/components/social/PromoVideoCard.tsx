import { useRef, useState } from "react";
import { Play, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import clip from "@/assets/mycollectai-promo.mp4.asset.json";
import poster from "@/assets/mycollectai-promo-poster.jpg.asset.json";

export default function PromoVideoCard() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const start = () => {
    setPlaying(true);
    const node = video.current;
    if (!node) return;
    document.querySelectorAll("video").forEach(v => { if (v !== node) v.pause(); });
    void node.play();
  };

  return <article className="overflow-hidden rounded-lg border border-border bg-card">
    <div className="relative aspect-[9/14] overflow-hidden bg-muted">
      <video
        ref={video}
        className="h-full w-full object-contain"
        src={clip.url}
        poster={poster.url}
        playsInline
        controls={playing}
        preload="none"
        onPlay={() => setPlaying(true)}
        onEnded={() => setPlaying(false)}
      />
      {!playing && <Button variant="ghost" className="absolute inset-0 h-full w-full flex-col whitespace-normal rounded-none p-6 text-center" onClick={start} aria-label="Play the MyCollectAI promo video">
        <img src={poster.url} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        <span className="relative flex max-w-full flex-col items-center gap-4 rounded-lg bg-card/95 p-5 text-foreground">
          <Play className="h-10 w-10 text-primary" />
          <span className="font-display text-lg">Watch the 20-second promo</span>
        </span>
      </Button>}
    </div>
    <div className="p-4">
      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><Sparkles className="h-4 w-4" />Promo</div>
      <h3 className="break-words font-display text-lg font-semibold leading-snug">Scan. Value. Grade.</h3>
      <p className="mt-2 break-words text-sm text-muted-foreground">Pack opening to live scan to predicted grades — the whole app in one clip.</p>
    </div>
  </article>;
}
