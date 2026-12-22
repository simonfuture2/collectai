import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLiveScanner } from "@/hooks/use-live-scanner";
import { FX, drawScanFx, lerpQuad, type FxColors, type SQuad } from "@/lib/scanFx";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import {
  X, ChevronDown, HelpCircle, Zap, ZapOff, Volume2, VolumeX, ImageIcon, ArrowRight, Camera, Loader2, Check,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/use-admin";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import {
  LIVE, GAMES, LANGUAGES, PILL, FALLBACK_HINT, categoryFor, detectCard, emaQuad, errorPill, guideBox,
  loadOpenCV, trackPhase, loopPaused, nextLanguage, quadMotion,
  type LangId, type Quad, type ScanState,
} from "@/lib/liveDetect";
import { addToSession, clearSession, patchSession, readSession, removeFromSession, TRAY_LIMIT } from "@/lib/priceSession";
import { EDGES_TEXT, rejectionText } from "@/lib/scanRejection";
import { cropToBox, findCorners, loadPhoto, originalPath, shrink, toJpeg, upright } from "@/lib/cardCrop";
import { CAMERA_CONSTRAINTS, enableContinuousFocus, takeStill } from "@/lib/cameraStill";
import { parallelOf, ungradedPrice } from "@/lib/priceLadder";
import { readShopMode } from "@/lib/partnerShops";
import type { PriceCandidate } from "@/lib/packRip";
import ResultsStrip from "@/components/live/ResultsStrip";
import CardSheet from "@/components/live/CardSheet";
import ReviewSheet from "@/components/live/ReviewSheet";
import HelpSheet from "@/components/live/HelpSheet";
import ScanTutorial from "@/components/live/ScanTutorial";
import { useScanTutorial } from "@/hooks/use-scan-tutorial";
import { usePageScrollLock } from "@/hooks/use-page-scroll-lock";
import { isDuplicateTile, MODE_LABEL, selectedOf, type LiveTile, type ScanMode } from "@/components/live/types";

const LS = { lang: "live_lang", game: "live_game", sound: "live_sound", mode: "live_mode", camOk: "live_cam_ok" };
const TRAY_FULL_TEXT = "Tray full – remove a card or tap the arrow to review.";
const ls = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

const CAMERA_BLOCKED_TEXT = "Camera is blocked. Open Settings > Safari (or Chrome) > Camera and choose Allow, then come back.";
const NO_CAMERA_TEXT = "No camera found.";

type Perm = "checking" | "intro" | "starting" | "live" | "denied" | "nocamera";

const statusOf = async (error: unknown): Promise<{ status: number | null; body: any }> => {
  const ctx = (error as { context?: Response })?.context;
  if (!ctx || typeof ctx.status !== "number") return { status: null, body: null };
  let body: any = null;
  try { body = await ctx.clone().json(); } catch { /* ignore */ }
  return { status: ctx.status, body };
};

const sessionEntry = (t: LiveTile) => {
  if (!t.imagePath || t.id.startsWith("tmp-")) return null;
  const c = selectedOf(t);
  return {
    priceCheckId: t.id, imagePath: t.imagePath, name: c?.name ?? "No match", price: ungradedPrice(c?.ladder), at: t.at,
    number: c?.number ?? null, set: c?.set ?? null, parallel: c ? parallelOf(c.name) : null, language: t.language,
    candidateCount: t.candidates.length, productId: c?.productId ?? null, savedCardId: t.savedCardId,
    candidates: t.candidates, selectedId: t.selectedId, matchLevel: t.matchLevel, needsConfirmation: !!t.needsConfirmation,
    printed: t.printed, slab: t.slab ?? null,
  };
};

export default function LiveScan() {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();

  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [perm, setPerm] = useState<Perm>("checking");
  const [cvState, setCvState] = useState<"loading" | "ready" | "fallback">("loading");
  const [pill, setPill] = useState<{ state: ScanState; text: string; error?: boolean }>({ state: "searching", text: PILL.searching });
  const [torchCap, setTorchCap] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [lang, setLang] = useState<LangId>(() => ls(LS.lang, "any") as LangId);
  const [game, setGame] = useState(() => ls(LS.game, "auto"));
  const [sound, setSound] = useState(() => ls(LS.sound, "1") === "1");
  const [mode, setMode] = useState<ScanMode>(() => (readShopMode() || ls(LS.mode, "price") === "insight" ? "insight" : "price"));
  const sc = useLiveScanner();
  const location = useLocation();
  const debugOn = new URLSearchParams(location.search).get("debug") === "1";
  const [videoReady, setVideoReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanKind, setScanKind] = useState<"card" | "barcode">("card");
  const [rejection, setRejection] = useState<string | null>(null);

  const [tiles, setTiles] = useState<LiveTile[]>([]);
  const [pendingTile, setPendingTile] = useState<LiveTile | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [view, setView] = useState({ w: 0, h: 0, bottom: 0 });
  useEffect(() => { setSheetNotice(null); }, [openId]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const tutorial = useScanTutorial(userId, "price");
  const [gameOpen, setGameOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [metrics, setMetrics] = useState({ cvMs: 0, detMs: 0, lastMs: 0 });

  // Mutable loop state
  const cvRef = useRef<any>(null);
  const slowRef = useRef(false);
  const detTimes = useRef<number[]>([]);
  const quadRef = useRef<Quad | null>(null);       // smoothed, frame coords
  const rawQuadRef = useRef<Quad | null>(null);
  const lastSeenRef = useRef(0);
  const busyRef = useRef(false);
  const noticeUntilRef = useRef(0);
  const lastUpcRef = useRef<string | null>(null);
  const blockedRef = useRef(false);
  const tilesRef = useRef<LiveTile[]>([]);
  tilesRef.current = tiles;
  const settingsRef = useRef({ lang, game, scanKind, mode });
  settingsRef.current = { lang, game, scanKind, mode };
  blockedRef.current = !!openId || reviewOpen || helpOpen || tutorial.open || gameOpen || modeOpen || perm !== "live";

  /* ------------------------------ auth + device ------------------------------ */
  useEffect(() => {
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    if (!coarse || !navigator.mediaDevices?.getUserMedia) { navigate("/scan", { replace: true }); return; }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) { navigate(`/auth?mode=signup&next=${encodeURIComponent("/scan/live")}`, { replace: true }); return; }
      setUserId(session.user.id);
    });
  }, [navigate]);

  // Restore this session's live scans after a refresh.
  useEffect(() => {
    if (!userId) return;
    const saved = readSession().filter(s => s.imagePath.includes("/live-")).sort((a, b) => b.at - a.at).slice(0, TRAY_LIMIT);
    if (!saved.length) return;
    const restored: LiveTile[] = saved.map(s => {
      const candidates = s.candidates?.length ? s.candidates : s.productId ? [{ productId: s.productId, name: s.name, set: s.set ?? null, number: s.number ?? null, ladder: s.price != null ? { ungraded: s.price } : {}, url: `https://www.pricecharting.com/game/${s.productId}` }] : [];
      return {
        id: s.priceCheckId, kind: "card", status: s.productId || s.price != null ? "done" : "nomatch", preview: null, imagePath: s.imagePath,
        candidates, selectedId: s.selectedId !== undefined ? s.selectedId : s.productId ?? null, language: s.language ?? null,
        savedCardId: s.savedCardId ?? null, at: s.at, matchLevel: s.matchLevel, needsConfirmation: false,
        printed: s.printed, slab: s.slab ?? null,
      };
    });
    setTiles(restored);
    supabase.storage.from("card-images").createSignedUrls(restored.map(t => t.imagePath!), 3600).then(({ data }) => {
      if (!data) return;
      setTiles(prev => prev.map(t => ({ ...t, preview: t.preview ?? data.find(d => d.path === t.imagePath)?.signedUrl ?? null })));
    });
  }, [userId]);

  usePageScrollLock();

  /* ------------------------------ camera ------------------------------ */
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setTorchOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    // The camera request is the very first thing that runs, inside the tap itself: iPhone only shows its prompt then.
    const request = navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
    setPerm("starting");
    try {
      const stream = await request;
      streamRef.current = stream;
      lsSet(LS.camOk, "1");
      const v = videoRef.current;
      if (v) { v.muted = true; v.setAttribute("playsinline", ""); v.srcObject = stream; await v.play().catch(() => {}); }
      const track = stream.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as Record<string, unknown>;
      setTorchCap(!!caps.torch);
      void enableContinuousFocus(track);
      setPerm("live");
    } catch (e) {
      const name = (e as Error)?.name;
      setPerm(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "nocamera");
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      let granted = ls(LS.camOk, "") === "1";
      try {
        const st = await (navigator.permissions as any)?.query({ name: "camera" });
        if (st?.state === "granted") granted = true;
        if (st?.state === "denied") { setPerm("denied"); return; }
      } catch { /* not supported */ }
      if (granted) startCamera(); else setPerm("intro");
    })();
    return () => stopCamera();
  }, [userId, startCamera, stopCamera]);

  // The loop only starts once the video is really playing (iOS gives blank frames before that).
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const ready = () => { if (v.readyState >= 2 && v.videoWidth) { setVideoReady(true); if (sc.phaseRef.current === "idle") sc.setPhase("searching"); } };
    const lost = () => { setVideoReady(false); sc.setPhase("idle"); };
    v.addEventListener("loadeddata", ready); v.addEventListener("playing", ready); v.addEventListener("emptied", lost);
    ready();
    return () => { v.removeEventListener("loadeddata", ready); v.removeEventListener("playing", ready); v.removeEventListener("emptied", lost); };
  }, [perm]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop the camera when the tab is hidden; resume when it's back.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stopCamera();
      else if (userId && ls(LS.camOk, "") === "1" && !streamRef.current) startCamera();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [userId, startCamera, stopCamera]);

  // Lazy-load OpenCV only once the camera is live.
  useEffect(() => {
    if (perm !== "live" || cvRef.current || cvState === "fallback") return;
    const t0 = performance.now();
    loadOpenCV().then(cv => {
      cvRef.current = cv;
      const ms = Math.round(performance.now() - t0);
      setMetrics(m => ({ ...m, cvMs: ms }));
      console.log(`[live] opencv ready ${ms}ms`);
      setCvState("ready");
    }).catch((e) => { console.warn("[live] opencv failed, using guides", e); setCvState("fallback"); });
  }, [perm, cvState]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ torch: !torchOn } as any] }); setTorchOn(!torchOn); } catch { /* ignore */ }
  };

  /* ------------------------------ feedback ------------------------------ */
  const feedback = useCallback(() => {
    if (Capacitor.isNativePlatform()) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    else navigator.vibrate?.(15);
    if (!sound) return;
    try {
      const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(880, ac.currentTime); o.frequency.setValueAtTime(1320, ac.currentTime + 0.07);
      g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.18);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2);
      setTimeout(() => ac.close(), 400);
    } catch { /* ignore */ }
  }, [sound]);

  /** A short notice on the hint line under the frame; hints come back after `ms`. */
  const flashPill = (text: string, ms = 1800, error = true) => {
    setPill({ state: "searching", text, error });
    noticeUntilRef.current = performance.now() + ms;
  };
  const release = () => { busyRef.current = false; setBusy(false); };

  /* ------------------------------ capture → price-check ------------------------------ */
  /**
   * Sends one photo. `src.cropped` says whether the card's corners were found here; when they were not,
   * the photo check's box is used instead. Either way the saved photo ends up just the card, upright,
   * with the untouched photo kept beside it. The caller has already claimed busyRef.
   */
  const sendCard = useCallback(async (card: HTMLCanvasElement, startedAt: number, src: { still: HTMLCanvasElement; cropped: boolean; file?: Blob }) => {
    if (!userId) { release(); return; }
    if (tilesRef.current.length >= TRAY_LIMIT) { release(); flashPill(TRAY_FULL_TEXT, 1800, false); return; }
    sc.setPhase("capturing");
    if (Capacitor.isNativePlatform()) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}); else navigator.vibrate?.(8);
    const fallbackId = `tmp-${Date.now()}`;
    const blob: Blob | null = await new Promise(r => card.toBlob(r, "image/jpeg", LIVE.JPEG_QUALITY));
    if (!blob) { release(); sc.setPhase("searching"); flashPill("Couldn't take the photo. Try again."); return; }
    let preview = URL.createObjectURL(blob);
    setPill({ state: "capturing", text: PILL.capturing });
    const path = `${userId}/live-${Date.now()}.jpg`;
    try {
      sc.setPhase("checking");
      const original = src.file ?? await toJpeg(src.still, 0.95);
      const [up, kept] = await Promise.all([
        supabase.storage.from("card-images").upload(path, blob, { contentType: "image/jpeg" }),
        supabase.storage.from("card-images").upload(originalPath(path), original, { contentType: original.type || "image/jpeg" }),
      ]);
      if (up.error || kept.error) throw Object.assign(new Error((up.error ?? kept.error)!.message), { status: null });
      const s = settingsRef.current;
      const body: Record<string, unknown> = { imagePath: path, language: s.lang, cropped: src.cropped };
      const cat = categoryFor(s.game);
      if (cat) body.category = cat;
      const { data, error } = await supabase.functions.invoke("price-check", { body });
      if (!error && data?.rejected) {
        // Not a readable card front: nothing reaches the tray; hold the message until "Try again".
        URL.revokeObjectURL(preview);
        setRejection(rejectionText(data.reason));
        setPill({ state: "searching", text: PILL.searching });
        sc.setPhase("rejected");
        return;
      }
      if (error || data?.error) {
        const { status } = error ? await statusOf(error) : { status: 500 };
        throw Object.assign(new Error(data?.error || "failed"), { status });
      }
      // Final picture: the box crop when the corners weren't found here, then the turn that puts the text upright.
      const boxed = src.cropped ? card : cropToBox(src.still, data.box_2d);
      const finalCard = boxed ? upright(boxed, Number(data.rotation_needed) || 0) : card;
      if (finalCard !== card) {
        const finalBlob = await toJpeg(finalCard);
        const again = await supabase.storage.from("card-images").upload(path, finalBlob, { contentType: "image/jpeg", upsert: true });
        if (again.error) throw new Error("Couldn't save the upright photo. Try again.");
        URL.revokeObjectURL(preview); preview = URL.createObjectURL(finalBlob);
      }
      if (data?.noMatch) {
        URL.revokeObjectURL(preview);
        setRejection(data.message);
        setPill({ state: "searching", text: PILL.searching });
        sc.setPhase("rejected");
        return;
      }
      const candidates: PriceCandidate[] = data.candidates ?? [];
      const sel: PriceCandidate | null = data.needsConfirmation ? null : data.selected ?? candidates[0] ?? null;
      const id: string = data.priceCheckId ?? fallbackId;
      const language = data.identification?.language ?? null;
      const tile: LiveTile = {
        id, kind: "card", status: sel ? "done" : "nomatch", preview, imagePath: path, candidates, selectedId: sel?.productId ?? null,
        language, savedCardId: null, at: Date.now(), matchLevel: data.matchLevel, needsConfirmation: !!data.needsConfirmation, printed: data.identification?.best,
        slab: data.identification?.slab ? { ...data.identification.slab, rung: data.identification.rung ?? null } : null,
      };
      if (data.needsConfirmation) {
        setPendingTile(tile);
        setPill({ state: "capturing", text: "Which one is yours?" });
        sc.setPhase("result");
        return;
      }
      if (isDuplicateTile(tilesRef.current, tile)) {
        URL.revokeObjectURL(preview);
        flashPill("Already saved", 1800, false);
        sc.resultUntil.current = performance.now() + LIVE.RESULT_MS;
        sc.setPhase("result");
        return;
      }
      if (tilesRef.current.length >= TRAY_LIMIT) {
        URL.revokeObjectURL(preview);
        flashPill(TRAY_FULL_TEXT, 1800, false);
        sc.resultUntil.current = performance.now() + LIVE.RESULT_MS;
        sc.setPhase("result");
        return;
      }
      setTiles(prev => [tile, ...prev]);
      const entry = sessionEntry(tile);
      if (entry) addToSession(entry);
      feedback();
      const ms = Math.round(performance.now() - startedAt);
      setMetrics(m => ({ ...m, lastMs: ms }));
      console.log(`[live] tap→price ${ms}ms server=${data.latencyMs}ms photo=${card.width}x${card.height} match=${sel?.name ?? "none"}`);
      setPill({ state: "capturing", text: sel ? `Found – ${sel.name}` : "No match – tap the card below" });
      sc.resultUntil.current = performance.now() + LIVE.RESULT_MS;
      sc.setPhase("result");
    } catch (e) {
      const status = (e as { status?: number | null }).status ?? null;
      URL.revokeObjectURL(preview);
      const { text } = errorPill(status);
      console.warn("[live] price-check failed", status, (e as Error).message);
      setPill({ state: "searching", text, error: true });
      sc.resultUntil.current = performance.now() + LIVE.ERROR_PAUSE_MS;
      sc.setPhase("error");
    } finally {
      release();
    }
  }, [userId, feedback]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Frame area ÷ on-screen visible area, so "Move closer" matches what the user sees (object-fit: cover crops). */
  const visibleShare = (v: HTMLVideoElement, FW: number, FH: number) => {
    const root = rootRef.current;
    if (!root) return 1;
    const cw = root.clientWidth, ch = root.clientHeight;
    const s = Math.max(cw / v.videoWidth, ch / v.videoHeight), k = FW / v.videoWidth;
    const vis = Math.min(FW, (cw / s) * k) * Math.min(FH, (ch / s) * k);
    return vis > 0 ? (FW * FH) / vis : 1;
  };

  /* ------------------------------ guide box ------------------------------ */
  const land = view.w > view.h;
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => setView(prev => {
      const next = { w: root.clientWidth, h: root.clientHeight, bottom: bottomRef.current?.offsetTop ?? 0 };
      return prev.w === next.w && prev.h === next.h && prev.bottom === next.bottom ? prev : next;
    });
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    if (bottomRef.current) ro.observe(bottomRef.current);
    measure();
    return () => ro.disconnect();
  }, [land, perm]);
  const box = guideBox(view.w || 1, view.h || 1, view.bottom);
  const boxRef = useRef(box);
  boxRef.current = box;

  /** Guide quad in frame coords (fallback / manual without a detection). */
  const guideQuad = useCallback((): Quad | null => {
    const v = videoRef.current, root = rootRef.current;
    if (!v?.videoWidth || !root) return null;
    const cw = root.clientWidth, ch = root.clientHeight, vw = v.videoWidth, vh = v.videoHeight;
    const s = Math.max(cw / vw, ch / vh), ox = (cw - vw * s) / 2, oy = (ch - vh * s) / 2;
    const g = boxRef.current;
    const k = LIVE.FRAME_WIDTH / vw;
    const toF = (x: number, y: number) => ({ x: ((x - ox) / s) * k, y: ((y - oy) / s) * k });
    return [toF(g.x, g.y), toF(g.x + g.w, g.y), toF(g.x + g.w, g.y + g.h), toF(g.x, g.y + g.h)];
  }, []);

  /** Finds the card on the full-size photo (flattened, 3% margin, long side up) and sends it; without corners the whole photo goes and the photo check says where the card is. */
  const scanStill = useCallback(async (still: HTMLCanvasElement, startedAt: number, file?: Blob) => {
    const found = await findCorners(still);
    await sendCard(found ? upright(found, 0) : shrink(still), startedAt, { still, cropped: !!found, file });
  }, [sendCard]);

  /** Shutter only: one full-size still per tap. */
  const captureNow = useCallback(async () => {
    const v = videoRef.current;
    if (!v?.videoWidth || busyRef.current) return;
    busyRef.current = true; setBusy(true);
    sc.setPhase("capturing");
    setPill({ state: "capturing", text: PILL.capturing });
    const startedAt = performance.now();
    try {
      const still = await takeStill(streamRef.current?.getVideoTracks()[0], v);
      if (!still) throw new Error("no picture");
      await scanStill(still, startedAt);
    } catch (e) {
      console.warn("[live] capture failed", e);
      release(); sc.setPhase("searching");
      flashPill("Couldn't take the photo. Try again.");
    }
  }, [scanStill]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------ frame loop ------------------------------ */
  // One hint-only loop. It never captures; only the shutter calls captureNow.
  useEffect(() => {
    if (perm !== "live" || scanKind !== "card" || !videoReady) return;
    if (!frameRef.current) frameRef.current = document.createElement("canvas");
    const frame = frameRef.current;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (!v?.videoWidth || blockedRef.current || document.hidden) return;
      const now = performance.now();
      const phase = sc.phaseRef.current;
      const dbg = sc.debugRef.current;
      if (loopPaused(phase)) return;
      sc.tickFrame(now);

      const FW = LIVE.FRAME_WIDTH, FH = Math.round(v.videoHeight * FW / v.videoWidth);
      if (frame.width !== FW) { frame.width = FW; frame.height = FH; }
      const ctx = frame.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(v, 0, 0, FW, FH);
      const useCv = cvRef.current && cvStateRef.current === "ready" && !slowRef.current;
      let found = false, coverage = 0, sharpness = 0, motion = 0, realCard = false;

      if (useCv) {
        const t0 = performance.now();
        let det = null;
        try { det = detectCard(cvRef.current, frame); } catch (e) { console.warn("[live] detect error", e); }
        const dt = performance.now() - t0;
        dbg.detMs = Math.round(dt);
        detTimes.current.push(dt);
        if (detTimes.current.length > LIVE.SLOW_SAMPLE) detTimes.current.shift();
        if (detTimes.current.length === LIVE.SLOW_SAMPLE) {
          const med = [...detTimes.current].sort((x, y) => x - y)[Math.floor(LIVE.SLOW_SAMPLE / 2)];
          if (Math.random() < 0.1) setMetrics(m => ({ ...m, detMs: Math.round(med) }));
          if (med > LIVE.SLOW_FRAME_MS) { slowRef.current = true; console.warn(`[live] slow detection ${Math.round(med)}ms → guides`); setCvState("fallback"); }
        }
        if (det) {
          motion = quadMotion(rawQuadRef.current, det.quad) / FW;
          rawQuadRef.current = det.quad;
          quadRef.current = emaQuad(quadRef.current, det.quad);
          lastSeenRef.current = now; realCard = true;
          found = true; coverage = det.coverage * visibleShare(v, FW, FH);
          sharpness = det.sharpness;
        } else if (now - lastSeenRef.current > LIVE.LOST_AFTER_MS) {
          quadRef.current = null; rawQuadRef.current = null;
        } else if (quadRef.current) { found = true; coverage = 0.3; }
      } else {
        // Fixed guides while OpenCV is loading, unavailable or too slow. No frame can fire a capture.
        quadRef.current = guideQuad();
        rawQuadRef.current = null;
        dbg.detMs = 0;
      }
      dbg.found = realCard; dbg.area = Math.round(coverage * 100); dbg.sharpness = Math.round(sharpness);
      dbg.motion = Math.round(motion * 1000) / 1000;

      // Result / error: hold the message, then go back to hints.
      if (phase === "result" || phase === "error") {
        if (now < sc.resultUntil.current) return;
        sc.setPhase("searching");
      }
      // A short notice (already saved, tray full) stays readable before the hints return.
      if (now < noticeUntilRef.current) return;

      if (!useCv) {
        sc.setPhase("searching");
        setPill(p => p.text === FALLBACK_HINT && !p.error ? p : { state: "searching", text: FALLBACK_HINT });
        return;
      }
      const next = trackPhase(found, coverage);
      sc.setPhase(next);
      const st: ScanState = next === "tracking" ? "closer" : next === "steady" ? "steady" : "searching";
      const text = PILL[st];
      setPill(p => (p.state === st && p.text === text && !p.error ? p : { state: st, text }));
    }, LIVE.FRAME_INTERVAL_MS);
    return () => clearInterval(id);
  }, [perm, scanKind, videoReady, guideQuad]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------ overlay drawing (laser-scan effects) ------------------------------ */
  // Own requestAnimationFrame loop (up to 60 fps), separate from the ~10 fps detection loop.
  // Visual only: reads quadRef / phase refs, never changes detection or capture.
  const [fxOn, setFxOn] = useState(() => ls(FX.LS_KEY, "1") === "1");
  const fxOnRef = useRef(fxOn); fxOnRef.current = fxOn;
  const fxRef = useRef<{ from: SQuad | null; to: SQuad | null; at: number; src: unknown; resultAt: number | null; lastPhase: string }>({ from: null, to: null, at: 0, src: null, resultAt: null, lastPhase: "idle" });
  useEffect(() => {
    if (perm !== "live" || scanKind !== "card") return;
    const reducedMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let colors: FxColors | null = null;
    const step = () => {
      raf = requestAnimationFrame(step);
      if (blockedRef.current || document.hidden) return;
      const c = overlayRef.current, v = videoRef.current, root = rootRef.current;
      if (!c || !v?.videoWidth || !root) return;
      const dpr = window.devicePixelRatio || 1, cw = root.clientWidth, ch = root.clientHeight;
      if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); colors = null; }
      if (!colors) {
        const css = getComputedStyle(root), g = (n: string) => css.getPropertyValue(n).trim();
        colors = { gold: g("--primary"), ok: g("--cam-ok"), err: g("--destructive"), fg: g("--cam-fg"), azure: g("--secondary") };
      }
      const cols = colors;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      const s = Math.max(cw / v.videoWidth, ch / v.videoHeight), ox = (cw - v.videoWidth * s) / 2, oy = (ch - v.videoHeight * s) / 2;
      const k = v.videoWidth / LIVE.FRAME_WIDTH;
      const toS = (p: { x: number; y: number }) => ({ x: p.x * k * s + ox, y: p.y * k * s + oy });
      const now = performance.now();
      const fx = fxRef.current;
      const src = quadRef.current;
      const guide = !src;
      const target = (src ?? guideQuad())?.map(toS) as SQuad | undefined;
      if (!target) return;
      // Interpolate corners between detection updates.
      if (src !== fx.src || !fx.to) {
        fx.from = fx.to && fx.from ? lerpQuad(fx.from, fx.to, Math.min(1, (now - fx.at) / FX.INTERP_MS)) : target;
        fx.to = target; fx.at = now; fx.src = src;
      }
      const q = lerpQuad(fx.from!, fx.to, Math.min(1, (now - fx.at) / FX.INTERP_MS));
      const phase = sc.phaseRef.current;
      if (phase === "result" && fx.lastPhase !== "result") fx.resultAt = now;
      fx.lastPhase = phase;
      drawScanFx(ctx, {
        q, guide, phase, phaseAge: now - sc.phaseSince.current, now,
        resultAge: fx.resultAt != null ? now - fx.resultAt : null,
        insight: settingsRef.current.mode === "insight",
        reduced: !!reducedMq?.matches || !fxOnRef.current,
        colors: cols,
        a: (t, al) => `hsl(${cols[t]} / ${al})`,
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [perm, scanKind, guideQuad]); // eslint-disable-line react-hooks/exhaustive-deps

  const cvStateRef = useRef(cvState);
  cvStateRef.current = cvState;

  /* ------------------------------ barcode mode ------------------------------ */
  const lookupBarcode = useCallback(async (upc: string) => {
    if (upc === lastUpcRef.current || busyRef.current) return;
    lastUpcRef.current = upc; busyRef.current = true; setBusy(true);
    const tempId = `tmp-${Date.now()}`;
    setTiles(prev => [{ id: tempId, kind: "sealed", status: "checking", preview: null, imagePath: null, candidates: [], selectedId: null, language: null, savedCardId: null, at: Date.now() }, ...prev]);
    setPill({ state: "capturing", text: "Looking up barcode…" });
    try {
      const { data, error } = await supabase.functions.invoke("price-check", { body: { action: "barcode", upc } });
      if (error || data?.error) throw new Error(data?.error || "failed");
      if (!data.found) {
        setTiles(prev => prev.filter(t => t.id !== tempId));
        setPill({ state: "searching", text: "Barcode not in the price list", error: true });
        return;
      }
      setTiles(prev => prev.map(t => (t.id === tempId ? {
        ...t, id: `upc-${upc}-${Date.now()}`, status: "done",
        sealed: { name: data.product.name, set: data.product.set, price: data.product.price, url: data.product.url, chase: data.chase ?? [] },
      } : t)));
      feedback();
      setPill({ state: "searching", text: "Got it – next item" });
    } catch {
      setTiles(prev => prev.filter(t => t.id !== tempId));
      setPill({ state: "searching", text: "Busy – trying again", error: true });
      lastUpcRef.current = null;
    } finally { busyRef.current = false; setBusy(false); }
  }, [feedback]);

  useEffect(() => {
    if (perm !== "live" || scanKind !== "barcode") return;
    const v = videoRef.current;
    if (!v) return;
    const c = overlayRef.current?.getContext("2d");
    if (c && overlayRef.current) c.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    setPill({ state: "searching", text: "Point at a barcode" });
    let stop = () => {};
    let cancelled = false;
    const handle = (raw: string) => { const d = raw.replace(/\D/g, ""); if (d.length >= 8 && d.length <= 14 && !blockedRef.current) lookupBarcode(d); };
    const BD = (window as any).BarcodeDetector;
    if (BD) {
      const det = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      const id = window.setInterval(async () => {
        if (blockedRef.current || !v.videoWidth) return;
        try { const codes = await det.detect(v); if (codes?.[0]?.rawValue) handle(codes[0].rawValue); } catch { /* keep trying */ }
      }, 250);
      stop = () => clearInterval(id);
    } else {
      import("@zxing/browser").then(async ({ BrowserMultiFormatReader }) => {
        if (cancelled) return;
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoElement(v, (res) => { if (res) handle(res.getText()); });
        stop = () => controls.stop();
        if (cancelled) stop();
      }).catch(() => setPill({ state: "searching", text: "Barcode reader unavailable", error: true }));
    }
    return () => { cancelled = true; stop(); };
  }, [perm, scanKind, lookupBarcode]);

  /* ------------------------------ gallery ------------------------------ */
  const onGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || busyRef.current) return;
    busyRef.current = true; setBusy(true);
    const startedAt = performance.now();
    sc.setPhase("capturing");
    setPill({ state: "capturing", text: PILL.capturing });
    try {
      // The phone's own rotation is applied first, then the same crop and upright steps as a camera photo.
      await scanStill(await loadPhoto(f), startedAt, f);
    } catch (e) {
      console.warn("[live] library photo failed", e);
      release(); sc.setPhase("searching");
      flashPill("Couldn't open that photo. Try another one.");
    }
  };

  /* ------------------------------ sheet actions ------------------------------ */
  const openTile = pendingTile ?? tiles.find(t => t.id === openId) ?? null;

  useEffect(() => {
    // Restored tiles only carry the picked match; load the full list when opened.
    if (!openTile || openTile.needsConfirmation || openTile.kind !== "card" || openTile.candidates.length > 1 || openTile.id.startsWith("tmp-")) return;
    supabase.from("price_checks").select("candidates, selected_product_id, identification").eq("id", openTile.id).maybeSingle().then(({ data }) => {
      const list = (data?.candidates as PriceCandidate[] | null) ?? [];
      if (list.length) setTiles(prev => prev.map(t => (t.id === openTile.id ? { ...t, candidates: list, selectedId: data?.selected_product_id ?? t.selectedId } : t)));
    });
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectMatch = async (productId: number) => {
    const t = openTile; if (!t) return;
    const o = t.candidates.find(c => c.productId === productId);
    if (!o) return;
    setSheetBusy(true); setSheetNotice(null);
    const { data, error } = await supabase.functions.invoke("price-check", { body: { action: "select", priceCheckId: t.id, productId } });
    setSheetBusy(false);
    if (error || data?.error) { setSheetNotice({ text: "Couldn't save your choice. Try again.", error: true }); return; }
    if (t.needsConfirmation) {
      const confirmed: LiveTile = { ...t, selectedId: productId, needsConfirmation: false, status: "done" };
      if (isDuplicateTile(tilesRef.current, confirmed)) {
        if (t.preview) URL.revokeObjectURL(t.preview);
        setPendingTile(null); setOpenId(null);
        flashPill("Already saved", 1800, false);
        return;
      }
      if (tilesRef.current.length >= TRAY_LIMIT) {
        setSheetNotice({ text: TRAY_FULL_TEXT, error: true });
        return;
      }
      setTiles(prev => [confirmed, ...prev]); setPendingTile(null); setOpenId(t.id);
      const entry = sessionEntry(confirmed);
      if (entry) addToSession(entry);
    } else {
      const updated: LiveTile = { ...t, selectedId: productId, status: "done" };
      setTiles(prev => prev.map(x => x.id === t.id ? updated : x));
      const entry = sessionEntry(updated);
      if (entry) patchSession(t.id, entry);
    }
    if (t.savedCardId) {
      await supabase.from("cards").update({ card_name: o.name, card_set: o.set, pricecharting_id: productId, pc_prices: o.ladder, estimated_value_low: o.ladder.ungraded ?? null, estimated_value_high: o.ladder.ungraded ?? null })
        .eq("id", t.savedCardId).eq("analysis_depth", "price_only");
    }
  };

  /** Cards for a collection are photographed front and back on their own screen. */
  const openCollect = useCallback((ids: string[]) => {
    const items = ids.map(id => selectedOf(tilesRef.current.find(t => t.id === id) as LiveTile)).filter(Boolean)
      .map(c => ({ productId: c!.productId, finish: parallelOf(c!.name) ?? "Normal", name: c!.name }));
    if (!items.length) return;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    navigate("/scan/collect", { state: { items } });
  }, [navigate]);

  const saveOne = useCallback(async (id: string): Promise<string> => {
    if (settingsRef.current.mode !== "insight") throw new Error("Use Add to collection to save this card with front and back photos.");
    const { data, error } = await supabase.functions.invoke("price-check-save", { body: { priceCheckId: id, scanPurpose: "insight", frontOnly: true } });
    let cardId: string | undefined = data?.cardId;
    let saveError = data?.error as string | undefined;
    if (error) { const { body } = await statusOf(error); cardId = body?.cardId; saveError = body?.error ?? saveError ?? (error as Error).message; }
    if (!cardId) throw new Error(saveError || "Could not save");
    setTiles(prev => prev.map(t => (t.id === id ? { ...t, savedCardId: cardId! } : t)));
    patchSession(id, { savedCardId: cardId });
    return cardId;
  }, []);

  const sheetSave = async () => {
    if (!openTile) return;
    if (mode !== "insight") { openCollect([openTile.id]); return; }
    setSheetBusy(true); setSheetNotice(null);
    const cardName = selectedOf(openTile)?.name ?? "this card";
    try { await saveOne(openTile.id); setSheetNotice({ text: "Saved to Insights. Free, price only.", error: false }); }
    catch (e) { setSheetNotice({ text: `Couldn't save ${cardName}: ${(e as Error).message}`, error: true }); }
    finally { setSheetBusy(false); }
  };

  const removeTile = (t: LiveTile) => {
    setTiles(prev => prev.filter(x => x.id !== t.id));
    removeFromSession(t.id);
  };

  const clearAll = () => {
    tiles.forEach(t => removeFromSession(t.id));
    if (!tiles.length) clearSession();
    setTiles([]); setReviewOpen(false); lastUpcRef.current = null;
  };

  const close = () => {
    stopCamera();
    if (window.history.length > 1) navigate(-1); else navigate("/dashboard");
  };

  const shutter = () => {
    if (scanKind === "barcode") return;
    if (tilesRef.current.length >= TRAY_LIMIT) { flashPill(TRAY_FULL_TEXT, 1800, false); return; }
    const phase = sc.phaseRef.current;
    if (busyRef.current || phase === "rejected" || phase === "idle") return;
    noticeUntilRef.current = 0;
    void captureNow();
  };

  const tryAgain = () => {
    setRejection(null);
    sc.setPhase("searching");
    setPill({ state: "searching", text: PILL.searching });
  };

  const closeSheet = () => {
    if (pendingTile?.preview) URL.revokeObjectURL(pendingTile.preview);
    setPendingTile(null); setOpenId(null); setSheetNotice(null);
  };

  const langMeta = LANGUAGES.find(l => l.id === lang) ?? LANGUAGES[0];
  const gameMeta = GAMES.find(g => g.id === game) ?? GAMES[0];
  const done = tiles.filter(t => t.status !== "checking");
  const trayFull = tiles.length >= TRAY_LIMIT;
  const d = sc.debug;

  /* ------------------------------ controls (shared by portrait and landscape) ------------------------------ */
  const safeTop = "max(1rem, var(--sat))", safeBottom = "max(1rem, var(--sab))";
  const safeLeft = "max(0.75rem, var(--sal))", safeRight = "max(0.75rem, var(--sar))";
  // Every control sits in a z-30 layer whose wrappers ignore taps; only the controls themselves take them.
  const tap = "cam-glass pointer-events-auto flex min-h-12 items-center justify-center rounded-full";
  const hasTiles = tiles.length > 0;
  // Short phones: the side icon column would run into the bottom controls, so the icons join the row above the tray.
  const compact = !land && view.bottom > 0 && view.bottom - view.h * 0.25 < (torchCap ? 4 : 3) * 56;
  const live = perm === "live";
  const centre = { left: box.x + box.w / 2, top: box.y + box.h / 2 };

  const modeBtn = (
    <button type="button" onClick={() => setModeOpen(true)} className={`${tap} gap-1 px-4 text-sm font-medium`}>
      {MODE_LABEL[mode]} <ChevronDown className="h-4 w-4" />
    </button>
  );
  const closeBtn = <button type="button" aria-label="Close scanner" onClick={close} className={`${tap} w-12`}><X className="h-5 w-5" /></button>;
  const icons = live && (
    <>
      <RoundBtn label="Help" onClick={() => tutorial.setOpen(true)}><HelpCircle className="h-5 w-5" /></RoundBtn>
      <RoundBtn label={`Language: ${langMeta.label}`} onClick={() => { const n = nextLanguage(lang); setLang(n); lsSet(LS.lang, n); }}>
        <span className="text-lg leading-none">{langMeta.flag}</span>
      </RoundBtn>
      {torchCap && <RoundBtn label="Flash" onClick={toggleTorch}>{torchOn ? <Zap className="h-5 w-5" /> : <ZapOff className="h-5 w-5" />}</RoundBtn>}
      <RoundBtn label={sound ? "Sound off" : "Sound on"} onClick={() => { setSound(!sound); lsSet(LS.sound, sound ? "0" : "1"); }}>
        {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
      </RoundBtn>
    </>
  );
  const galleryBtn = (
    <button type="button" aria-label="Scan a photo from your gallery" onClick={() => fileRef.current?.click()} className={`${tap} w-12 shrink-0`}><ImageIcon className="h-5 w-5" /></button>
  );
  const hint = live && (
    <div role="status" aria-live="polite" data-testid="scan-hint"
      className={`cam-glass line-clamp-2 max-w-full rounded-2xl px-4 py-1 text-center text-sm font-medium leading-5 ${pill.error ? "border-destructive" : ""} ${pill.state === "capturing" ? "cam-ok" : ""}`}>
      {trayFull ? TRAY_FULL_TEXT : pill.text}
    </div>
  );
  const gameBtn = (
    <button type="button" onClick={() => setGameOpen(true)} className={`${tap} min-w-0 gap-1 px-4 text-sm font-medium`}>
      <span className="truncate">{gameMeta.label}</span><ChevronDown className="h-4 w-4 shrink-0" />
    </button>
  );
  const shutterBtn = (
    <button type="button" aria-label="Capture" onClick={shutter} disabled={!live || scanKind === "barcode" || busy || !!rejection || trayFull}
      className="pointer-events-auto flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-full border-4 border-[hsl(var(--cam-fg))] disabled:opacity-40">
      <span className={`h-14 w-14 rounded-full ${pill.state === "capturing" ? "cam-ok-bg" : "bg-[hsl(var(--cam-fg))]"}`} />
    </button>
  );
  const kindToggle = (
    <div className={`cam-glass pointer-events-auto flex shrink-0 overflow-hidden text-xs font-medium ${land ? "flex-col rounded-3xl" : "rounded-full"}`}>
      {(["card", "barcode"] as const).map(k => (
        <button key={k} type="button" aria-pressed={scanKind === k} onClick={() => setScanKind(k)}
          className={`min-h-12 px-2 ${land ? "w-[4.5rem]" : "min-w-14"} ${scanKind === k ? "bg-[hsl(var(--cam-fg))] text-[hsl(var(--cam-bg))]" : ""}`}>{k === "card" ? "Card" : "Barcode"}</button>
      ))}
    </div>
  );
  const reviewBtn = (
    <button type="button" aria-label="Review scans" disabled={!done.length} onClick={() => setReviewOpen(true)}
      className="pointer-events-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-full gradient-primary disabled:opacity-40"><ArrowRight className="h-5 w-5" /></button>
  );
  const tray = (vertical: boolean) => <ResultsStrip tiles={tiles} vertical={vertical} onOpen={(t) => setOpenId(t.id)} onRemove={removeTile} />;

  /* ------------------------------ render ------------------------------ */
  return (
    <div ref={rootRef} data-guide={view.w ? [box.x, box.y, box.w, box.h].map(Math.round).join(",") : undefined} className="cam-surface fixed inset-x-0 top-0 z-40 h-[100dvh] overflow-hidden select-none touch-manipulation">
      {/* Camera layer: picture and outline only. It never takes a tap. */}
      <div className="pointer-events-none absolute inset-0 touch-none">
        <video ref={videoRef} autoPlay playsInline muted className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onGallery} />

      {isAdmin && debugOn && (
        <div data-testid="live-debug" className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-md cam-glass px-2 py-1 font-mono text-[10px] leading-tight" style={{ marginTop: "var(--sat)" }}>
          <div>manual shutter · state {sc.phase}</div>
          <div>fps {d.fps} · det {d.detMs}ms · {cvState === "ready" && !slowRef.current ? "opencv" : cvState === "loading" ? "guides (cv loading)" : "guides"}</div>
          <div>card {d.found ? "yes" : "no"} {d.area}% · sharp {d.sharpness} · motion {d.motion}</div>
          <div>inflight {busyRef.current ? "yes" : "no"} · camera {videoRef.current?.videoWidth ?? 0}x{videoRef.current?.videoHeight ?? 0}</div>
          <div>cv {metrics.cvMs}ms · tap→price {metrics.lastMs}ms · video {videoReady ? "ready" : "waiting"}</div>
        </div>
      )}

      {/* Permission / loading states: placed between the top bar and the bottom block so nothing can cover them. */}
      {!live && (
        <div data-testid="camera-panel" className="absolute z-30 overflow-y-auto"
          style={land
            ? { top: 0, bottom: 0, left: `calc(${safeLeft} + ${hasTiles ? "14rem" : "9rem"})`, right: `calc(${safeRight} + 9rem)` }
            : { left: 0, right: 0, top: `calc(${safeTop} + 3.5rem)`, bottom: view.h ? Math.max(0, view.h - view.bottom) : 0 }}>
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-3 text-center">
            {perm === "checking" || perm === "starting" ? (
              <><Loader2 className="h-8 w-8 animate-spin" /><p className="mt-3 text-sm cam-muted">Starting camera…</p></>
            ) : perm === "intro" ? (
              <>
                <div className="mb-5 flex h-20 w-20 shrink-0 items-center justify-center rounded-full gradient-primary"><Camera className="h-9 w-9" /></div>
                <h1 className="font-display text-2xl font-bold">Scan cards with your camera</h1>
                <p className="mt-2 text-sm cam-muted">MyCollectAI uses your camera to scan cards.</p>
                <Button className="mt-6 h-14 w-full max-w-xs shrink-0 gradient-primary text-base" onClick={() => void startCamera()}>Allow camera</Button>
              </>
            ) : (
              <>
                <p role="alert" className="max-w-sm font-display text-xl font-bold leading-snug">{perm === "denied" ? CAMERA_BLOCKED_TEXT : NO_CAMERA_TEXT}</p>
                <Button className="mt-6 h-14 w-full max-w-xs shrink-0 gradient-primary text-base" onClick={() => fileRef.current?.click()}><ImageIcon className="mr-2 h-5 w-5" />Choose a photo instead</Button>
                {perm === "denied" && <Button variant="ghost" className="mt-2 h-12 shrink-0 px-6" onClick={() => void startCamera()}>Try again</Button>}
              </>
            )}
          </div>
        </div>
      )}

      {/* Messages inside the frame */}
      {live && cvState === "loading" && scanKind === "card" && !busy && !rejection && (
        <div role="status" className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-full cam-glass px-3 py-1 text-xs" style={{ left: centre.left, top: box.y + 12 }}>
          <Loader2 className="mr-1 inline h-3 w-3 animate-spin" />Starting camera…
        </div>
      )}
      {live && busy && scanKind === "card" && (
        <div role="status" className="pointer-events-none absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full cam-glass px-4 py-2 text-sm font-medium" style={centre}>
          <Loader2 className="h-4 w-4 animate-spin" />Reading your card...
        </div>
      )}
      {rejection && (
        <div role="alertdialog" aria-label="Scan not accepted" className="absolute z-30 flex w-[min(28rem,80vw)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-5 rounded-3xl cam-glass px-6 py-7 text-center" style={centre}>
          <p className="font-display text-2xl font-bold leading-snug sm:text-3xl">{rejection}</p>
          <Button className="h-14 gradient-primary px-10 text-lg text-primary-foreground" onClick={tryAgain}>{rejection === EDGES_TEXT ? "Retake" : "Try again"}</Button>
        </div>
      )}

      {land ? (
        <>
          {/* Left column: mode, tray, gallery and game */}
          <div data-testid="left-rail" className="pointer-events-none absolute bottom-0 top-0 z-30 flex w-[13.5rem] flex-col gap-2" style={{ left: safeLeft, paddingTop: safeTop, paddingBottom: safeBottom }}>
            <div className="self-start">{modeBtn}</div>
            <div className="min-h-0 flex-1">{(live || hasTiles) && <div className="pointer-events-auto h-full">{tray(true)}</div>}</div>
            {live && <div className="flex items-center gap-2">{galleryBtn}<div className="min-w-0 flex-1 [&>button]:w-full">{gameBtn}</div></div>}
          </div>
          {/* Right column: shutter side, then close and icons */}
          <div data-testid="right-rail" className="pointer-events-none absolute bottom-0 top-0 z-30 flex gap-2" style={{ right: safeRight, paddingTop: safeTop, paddingBottom: safeBottom }}>
            {live ? <div className="flex flex-col items-center justify-between">{kindToggle}{shutterBtn}{reviewBtn}</div>
              : hasTiles && <div className="flex flex-col items-center justify-end">{reviewBtn}</div>}
            <div className="flex flex-col items-center gap-2">{closeBtn}{icons}</div>
          </div>
          {/* Hint line right under the frame */}
          <div className="pointer-events-none absolute -translate-x-1/2" style={{ left: centre.left, top: box.y + box.h + 8, width: "max-content", maxWidth: Math.max(box.w + 120, 260) }}>{hint}</div>
        </>
      ) : (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between" style={{ paddingTop: safeTop, paddingLeft: safeLeft, paddingRight: safeRight }}>{modeBtn}{closeBtn}</div>
          {live && !compact && <div className="pointer-events-none absolute top-1/4 z-30 flex flex-col gap-2" style={{ right: safeRight }}>{icons}</div>}
          <div ref={bottomRef} className="pointer-events-none absolute inset-x-0 bottom-0 z-30" style={{ paddingBottom: safeBottom, paddingLeft: safeLeft, paddingRight: safeRight }}>
            {live && (
              <>
                {/* Hint line right under the frame; fixed height so the frame never jumps when the text changes. */}
                <div className="mb-2 flex h-12 items-center justify-center">{hint}</div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  {galleryBtn}
                  {compact && <div className="pointer-events-auto flex min-w-0 flex-1 justify-center gap-2 overflow-x-auto">{icons}</div>}
                  {kindToggle}
                </div>
              </>
            )}
            {/* Until the camera is on, only saved scans and the review arrow stay. */}
            {(live || hasTiles) && <div className="pointer-events-auto">{tray(false)}</div>}
            {live ? (
              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="min-w-0 justify-self-start">{gameBtn}</div>
                {shutterBtn}
                <div className="justify-self-end">{reviewBtn}</div>
              </div>
            ) : hasTiles && <div className="mt-3 flex justify-end">{reviewBtn}</div>}
          </div>
        </>
      )}

      <CardSheet tile={openTile} mode={mode} onClose={closeSheet} onSelect={selectMatch} onSave={sheetSave} busy={sheetBusy} notice={sheetNotice} />
      <ReviewSheet open={reviewOpen} onOpenChange={setReviewOpen} tiles={done} onAdd={openCollect} onClear={clearAll} />
      <ScanTutorial mode="price" open={tutorial.open} onClose={() => tutorial.setOpen(false)} hidden={tutorial.hidden} onHidden={tutorial.setHidden}
        onMoreTips={() => { tutorial.setOpen(false); setHelpOpen(true); }} />
      <HelpSheet open={helpOpen} onOpenChange={setHelpOpen} effects={fxOn} onEffects={(on) => { setFxOn(on); lsSet(FX.LS_KEY, on ? "1" : "0"); }} />

      <Drawer open={gameOpen} onOpenChange={setGameOpen}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md px-4 pb-8">
            <DrawerTitle className="py-3 font-display text-lg">Which game?</DrawerTitle>
            <div className="grid grid-cols-3 gap-2">
              {GAMES.map(g => (
                <button key={g.id} type="button" onClick={() => { setGame(g.id); lsSet(LS.game, g.id); setGameOpen(false); }}
                  className={`flex min-h-12 items-center justify-center gap-1 rounded-xl border px-2 py-3 text-sm ${g.id === game ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}>
                  {g.id === game && <Check className="h-3.5 w-3.5 text-primary" />}{g.label}
                </button>
              ))}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={modeOpen} onOpenChange={setModeOpen}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md px-4 pb-8">
            <DrawerTitle className="py-3 font-display text-lg">What happens when you save?</DrawerTitle>
            {(["price", "insight"] as ScanMode[]).map(m => (
              <button key={m} type="button" onClick={() => { setMode(m); lsSet(LS.mode, m); setModeOpen(false); }}
                className={`mb-2 flex min-h-14 w-full items-center justify-between rounded-xl border px-4 py-3 text-left ${m === mode ? "border-primary bg-primary/10" : "border-border"}`}>
                <span>
                  <span className="block font-semibold">{MODE_LABEL[m]}</span>
                  <span className="text-xs text-muted-foreground">{m === "price" ? "See the price, save if you want" : "At a show or shop – save without owning"}</span>
                </span>
                {m === mode && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            <button type="button" onClick={() => { setModeOpen(false); stopCamera(); navigate("/scan/collect"); }}
              className="flex min-h-14 w-full items-center justify-between rounded-xl border border-border px-4 py-3 text-left">
              <span>
                <span className="block font-semibold">Add to collection</span>
                <span className="text-xs text-muted-foreground">Front and back photos, step by step</span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function RoundBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="cam-glass pointer-events-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-full">{children}</button>;
}
