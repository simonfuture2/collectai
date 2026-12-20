// Live scanner state machine (see liveDetect.ts for the pure transition rules).
// Everything the frame loop reads lives in refs; React state is only a mirror for rendering.
import { useCallback, useEffect, useRef, useState } from "react";
import { LIVE, type ScanPhase } from "@/lib/liveDetect";

export type ScanDebug = {
  fps: number; detMs: number; found: boolean; area: number; sharpness: number; motion: number;
  hashDist: number | null; cooldownMs: number;
};

export function useLiveScanner() {
  const [phase, setPhaseState] = useState<ScanPhase>("idle");
  const phaseRef = useRef<ScanPhase>("idle");

  const phaseSince = useRef(0);
  const resultUntil = useRef(0);
  const debugRef = useRef<ScanDebug>({ fps: 0, detMs: 0, found: false, area: 0, sharpness: 0, motion: 0, hashDist: null, cooldownMs: 0 });
  const frameTimes = useRef<number[]>([]);
  const [debug, setDebug] = useState<ScanDebug>(debugRef.current);

  const setPhase = useCallback((p: ScanPhase) => {
    if (phaseRef.current === p) return;
    phaseRef.current = p; phaseSince.current = performance.now();
    setPhaseState(p);
  }, []);

  const tickFrame = useCallback((now: number) => {
    const t = frameTimes.current;
    t.push(now);
    while (t.length && now - t[0] > 1000) t.shift();
    debugRef.current.fps = t.length;
  }, []);

  // Mirror debug numbers 4×/s for the overlay.
  useEffect(() => {
    const id = window.setInterval(() => setDebug({ ...debugRef.current }), 250);
    return () => clearInterval(id);
  }, []);

  return {
    phase, phaseRef, setPhase, phaseSince, resultUntil,
    debugRef, debug, tickFrame,
    RESULT_MS: LIVE.RESULT_MS,
  };
}
