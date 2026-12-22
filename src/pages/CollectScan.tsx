import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Camera, Check, CheckCircle2, HelpCircle, Loader2, RefreshCw, Sun, TriangleAlert, X, Zap, ZapOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { pickBackPhoto } from "@/lib/backPhoto";
import {
  addedText, backStep, cleanCardName, collectText, isResumable, nextAfterSave, numberOfTotal, resumeStep, stepLabel, toQueue,
  type CollectStep, type QueueItem, type Side,
} from "@/lib/collectFlow";
import { createDraft, discardDraft, readDraftPhoto, saveDraftPhoto, type CollectDraft } from "@/lib/collectPhotos";
import { cropToBox, findCorners, loadPhoto, toJpeg, upright } from "@/lib/cardCrop";
import { EDGES_TEXT } from "@/lib/scanRejection";
import { CERT_ASK_TEXT, DUPLICATE_SLAB_TEXT, SLAB_COMPANY_NAMES, slabTitle, validCert } from "@/lib/slabLabel";
import type { CollectOption, CollectResult } from "@/lib/collectVerify";
import { CAMERA_CONSTRAINTS, enableContinuousFocus, takeStill } from "@/lib/cameraStill";
import HelpSheet from "@/components/live/HelpSheet";
import ScanTutorial from "@/components/live/ScanTutorial";
import { useScanTutorial } from "@/hooks/use-scan-tutorial";
import { usePageScrollLock } from "@/hooks/use-page-scroll-lock";

type Shot = { blob: Blob | null; url: string };
type SaveState = "idle" | "saving" | "saved" | "error";
type Cam = "off" | "starting" | "live" | "blocked";
type Outcome = { kind: "studying" } | { kind: "credits" } | { kind: "notStarted"; reason: string };

const QUEUE_KEY = "collect_queue";
const readQueue = (): { items: QueueItem[]; index: number } => {
  try { const q = JSON.parse(sessionStorage.getItem(QUEUE_KEY) ?? "null"); return { items: toQueue(q?.items), index: Number(q?.index) || 0 }; }
  catch { return { items: [], index: 0 }; }
};
const writeQueue = (q: { items: QueueItem[]; index: number }) => { try { sessionStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* storage unavailable */ } };

/** Reads the status and JSON body of a failed function call. */
const failure = async (error: unknown): Promise<{ status: number | null; message: string }> => {
  const ctx = (error as { context?: Response })?.context;
  let message = (error as Error)?.message ?? "Something went wrong";
  let status: number | null = null;
  if (ctx && typeof ctx.status === "number") {
    status = ctx.status;
    try { const body = await ctx.clone().json(); if (typeof body?.error === "string") message = body.error; } catch { /* not JSON */ }
  }
  return { status, message };
};

const bigBtn = "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-6 text-lg font-semibold disabled:opacity-50";
const primaryBtn = `${bigBtn} gradient-primary text-white`;
const quietBtn = `${bigBtn} cam-glass`;

const Photo = ({ shot, alt, className = "" }: { shot: Shot | null; alt: string; className?: string }) => (
  <div className={`flex items-center justify-center overflow-hidden rounded-2xl bg-[hsl(var(--cam-fg)/0.06)] ${className}`}>
    {shot ? <img src={shot.url} alt={alt} className="h-full w-full object-contain" /> : <span className="cam-muted text-sm">No photo</span>}
  </div>
);


export default function CollectScan() {
  const navigate = useNavigate();
  const location = useLocation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const checkingRef = useRef<string | null>(null);
  const takingRef = useRef(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [step, setStep] = useState<CollectStep>("ready");
  const [draft, setDraft] = useState<CollectDraft | null>(null);
  const [resume, setResume] = useState<{ draft: CollectDraft; front: string | null; back: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [shots, setShots] = useState<{ front: Shot | null; back: Shot | null }>({ front: null, back: null });
  const [save, setSave] = useState<{ front: SaveState; back: SaveState }>({ front: "idle", back: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [result, setResult] = useState<CollectResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [busy, setBusy] = useState<"confirm" | "add" | "discard" | "cert" | null>(null);
  const [isSlab, setIsSlab] = useState(false);
  const [certInput, setCertInput] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [cam, setCam] = useState<Cam>("off");
  const [torchCap, setTorchCap] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [queue, setQueue] = useState(readQueue);
  const [helpOpen, setHelpOpen] = useState(false);
  const tutorial = useScanTutorial(userId, "collect");

  const item = queue.items[queue.index] ?? null;
  const cameraStep = step === "front" || step === "back";
  const words = collectText(isSlab);

  /* ------------------------------ sign-in, hand-over, unfinished card ------------------------------ */
  useEffect(() => {
    const handed = toQueue((location.state as { items?: unknown } | null)?.items);
    if (handed.length) {
      const q = { items: handed, index: 0 };
      writeQueue(q); setQueue(q);
      navigate(location.pathname, { replace: true, state: null });
    }
    // Run once: the hand-over state is cleared right after it is stored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!alive) return;
      if (!session?.user) { navigate(`/auth?mode=signup&next=${encodeURIComponent("/scan/collect")}`, { replace: true }); return; }
      setUserId(session.user.id);
      const { data, error } = await supabase.from("collection_drafts").select("*")
        .eq("user_id", session.user.id).neq("status", "added").order("updated_at", { ascending: false }).limit(5);
      if (!alive) return;
      if (error) console.error("[collect] could not load unfinished cards", error.message);
      const open = ((data ?? []) as CollectDraft[]).find(isResumable);
      if (open) {
        const paths = [open.front_path, open.back_path].filter(Boolean) as string[];
        const { data: signed } = await supabase.storage.from("card-images").createSignedUrls(paths, 3600);
        const urlOf = (p: string | null) => (p ? signed?.find(s => s.path === p)?.signedUrl ?? null : null);
        if (alive) setResume({ draft: open, front: urlOf(open.front_path), back: urlOf(open.back_path) });
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [navigate]);

  usePageScrollLock();
  const startingRef = useRef(false);
  const [camIssue, setCamIssue] = useState<"denied" | "none" | "other">("other");

  /* ------------------------------ camera ------------------------------ */
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setTorchOn(false); setCam("off");
  }, []);

  const startCamera = useCallback(async () => {
    if (streamRef.current || startingRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) { setCamIssue("other"); setCam("blocked"); return; }
    // Asked for first, inside the tap itself: iPhone only shows its prompt then.
    const request = navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
    startingRef.current = true;
    setCam("starting");
    try {
      const stream = await request;
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) { v.muted = true; v.setAttribute("playsinline", ""); v.srcObject = stream; await v.play().catch(() => {}); }
      const caps = (stream.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as Record<string, unknown>;
      setTorchCap(!!caps.torch);
      void enableContinuousFocus(stream.getVideoTracks()[0]);
      setCam("live");
    } catch (e) {
      const name = (e as Error)?.name;
      console.warn("[collect] camera unavailable", name);
      setCamIssue(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" ? "none" : "other");
      setCam("blocked");
    } finally { startingRef.current = false; }
  }, []);

  useEffect(() => { if (cameraStep) void startCamera(); }, [cameraStep, startCamera]);
  useEffect(() => stopCamera, [stopCamera]);
  useEffect(() => () => { for (const s of [shots.front, shots.back]) if (s?.blob) URL.revokeObjectURL(s.url); },
    // Object URLs are released when the screen closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] }); setTorchOn(!torchOn); }
    catch (e) { console.warn("[collect] flash unavailable", (e as Error)?.message); setTorchCap(false); }
  };

  const takePhoto = async (side: Side) => {
    if (takingRef.current) return; // one still per tap
    takingRef.current = true;
    try { await shoot(side); } finally { takingRef.current = false; }
  };

  const shoot = async (side: Side) => {
    if (!userId) return;
    let still: HTMLCanvasElement | null = null;
    let file: Blob | null = null;
    const v = videoRef.current;
    if (cam === "live" && v && v.videoWidth > 0) {
      // One full-size still per tap: the camera's photo mode where there is one, else the full live picture.
      still = await takeStill(streamRef.current?.getVideoTracks()[0], v);
    } else {
      file = await pickBackPhoto(); // the phone's own camera or library, when the in-page camera is blocked
      if (file) still = await loadPhoto(file).catch(() => null);
    }
    if (!still) return;
    setNotice(null); setPreparing(true);
    try {
      // The draft starts with the first photo, so its untouched copy has a place to live.
      const current = draft ?? await createDraft({ pricecharting_id: item?.productId ?? null, finish: item?.finish ?? null });
      if (!draft) setDraft(current);
      const original = file ?? await toJpeg(still, 0.95);
      const [found, read] = await Promise.all([findCorners(still), readDraftPhoto(userId, current, side, original)]);
      if (side === "front") setIsSlab(read.is_slab); // the front photo says whether this is a slab
      const card = found ?? cropToBox(still, read.box_2d);
      if (!card) { setNotice(EDGES_TEXT); return; }
      // What the user approves next is exactly what gets saved: just the card, upright.
      const blob = await toJpeg(upright(card, read.rotation_needed));
      setShots(prev => { if (prev[side]?.blob) URL.revokeObjectURL(prev[side]!.url); return { ...prev, [side]: { blob, url: URL.createObjectURL(blob) } }; });
      setSave(prev => ({ ...prev, [side]: "idle" }));
      setStep(side === "front" ? "checkFront" : "checkBack");
    } catch (e) {
      console.error(`[collect] ${side} photo not prepared`, e);
      setNotice((e as Error)?.message || "We couldn't get your photo ready. Please try again.");
    } finally { setPreparing(false); }
  };

  /* ------------------------------ saving ------------------------------ */
  const looksGood = async (side: Side) => {
    const shot = shots[side];
    if (!userId || !shot?.blob || save[side] === "saving") return;
    setSave(prev => ({ ...prev, [side]: "saving" }));
    try {
      // The draft is kept as soon as it exists, so a retry after a failed upload reuses it.
      const current = draft ?? await createDraft({ pricecharting_id: item?.productId ?? null, finish: item?.finish ?? null });
      if (!draft) setDraft(current);
      const saved = await saveDraftPhoto(userId, current, side, shot.blob);
      setDraft(saved);
      setSave(prev => ({ ...prev, [side]: "saved" }));
      window.setTimeout(() => setStep(cur => (cur === (side === "front" ? "checkFront" : "checkBack") ? nextAfterSave(side, saved) : cur)), 900);
    } catch (e) {
      console.error(`[collect] ${side} photo not saved`, e);
      setSave(prev => ({ ...prev, [side]: "error" }));
    }
  };

  /* ------------------------------ photo checks ------------------------------ */
  const runChecks = useCallback(async (d: CollectDraft) => {
    setCheckError(null);
    const { data, error } = await supabase.functions.invoke("verify-collect-photos", { body: { draftId: d.id } });
    if (error || data?.error) {
      const f = error ? await failure(error) : { message: String(data.error) };
      setCheckError(f.message);
      return;
    }
    const r = data as CollectResult;
    if (!r.ok && r.retake) {
      setNotice(r.message ?? "Let's take that photo again.");
      setSave(prev => ({ ...prev, [r.retake!]: "idle" }));
      setStep(r.retake);
      return;
    }
    setResult(r);
    setIsSlab(!!r.slab); setCertInput(r.slab?.cert_partial ?? "");
    setDraft(prev => (prev ? { ...prev, extracted: r } : prev));
    setStep("result");
  }, []);

  useEffect(() => {
    if (step !== "checking" || !draft) { checkingRef.current = null; return; }
    if (checkingRef.current === draft.id) return; // one check per visit to this step
    checkingRef.current = draft.id;
    void runChecks(draft);
  }, [step, draft, runChecks]);

  /* ------------------------------ result actions ------------------------------ */
  const confirm = async (productId: number) => {
    if (!draft) return;
    setBusy("confirm"); setActionError(null);
    const { data, error } = await supabase.functions.invoke("verify-collect-photos", { body: { draftId: draft.id, action: "confirm", productId } });
    setBusy(null);
    if (error || data?.error) { setActionError(error ? (await failure(error)).message : String(data.error)); return; }
    setResult(data as CollectResult); setPickOpen(false);
  };

  const saveCert = async () => {
    if (!draft || !validCert(certInput)) return;
    setBusy("cert"); setActionError(null);
    const { data, error } = await supabase.functions.invoke("verify-collect-photos", { body: { draftId: draft.id, action: "cert", cert: certInput.trim() } });
    setBusy(null);
    if (error || data?.error) { setActionError(error ? (await failure(error)).message : String(data.error)); return; }
    setResult(data as CollectResult);
  };

  const addCard = async () => {
    if (!draft) return;
    setBusy("add"); setActionError(null);
    const { data, error } = await supabase.functions.invoke("collect-add", { body: { draftId: draft.id } });
    if (error || !data?.cardId) {
      setBusy(null);
      const body = error ? await (error as { context?: Response }).context?.clone().json().catch(() => null) : data;
      if (body?.alreadyInCollection && body.cardId) { setResult(prev => (prev ? { ...prev, duplicateCardId: String(body.cardId), message: DUPLICATE_SLAB_TEXT } : prev)); return; }
      setActionError(error ? (await failure(error)).message : String(data?.error ?? "Could not add the card. Please try again."));
      return;
    }
    const id = String(data.cardId);
    setCardId(id);
    const full = await supabase.functions.invoke("reanalyze-card", { body: { cardId: id, priceOnlyUpgrade: true } });
    if (full.error || full.data?.error) {
      const f = full.error ? await failure(full.error) : { status: 400, message: String(full.data.error) };
      setOutcome(f.status === 402 ? { kind: "credits" } : { kind: "notStarted", reason: f.message });
    } else setOutcome({ kind: "studying" });
    setBusy(null);
    stopCamera();
    setStep("added");
  };

  const resetCard = () => {
    for (const s of [shots.front, shots.back]) if (s?.blob) URL.revokeObjectURL(s.url);
    setDraft(null); setShots({ front: null, back: null }); setSave({ front: "idle", back: "idle" });
    setIsSlab(false); setCertInput("");
    setResult(null); setNotice(null); setCheckError(null); setActionError(null); setOutcome(null); setCardId(null); setPickOpen(false);
  };

  const nextCard = () => {
    const q = { items: queue.items, index: queue.index + 1 };
    const more = q.index < q.items.length;
    const next = more ? q : { items: [], index: 0 };
    writeQueue(next); setQueue(next);
    resetCard(); setStep("front");
  };

  const close = () => {
    stopCamera();
    if (window.history.length > 1) navigate(-1); else navigate("/dashboard");
  };

  const continueDraft = () => {
    if (!resume) return;
    const d = resume.draft;
    setDraft(d);
    setShots({ front: resume.front ? { blob: null, url: resume.front } : null, back: resume.back ? { blob: null, url: resume.back } : null });
    setSave({ front: d.front_path ? "saved" : "idle", back: d.back_path ? "saved" : "idle" });
    const to = resumeStep(d);
    if (to === "result") setResult(d.extracted as CollectResult);
    setIsSlab(!!d.extracted?.slab); setCertInput(d.extracted?.slab?.cert_partial ?? "");
    if (d.status === "failed" && d.extracted?.message) setNotice(String(d.extracted.message));
    setResume(null); setStep(to);
  };

  const startOver = async () => {
    if (!resume) return;
    setBusy("discard"); setActionError(null);
    try { await discardDraft(resume.draft); setResume(null); }
    catch (e) { console.error("[collect] could not remove the unfinished card", e); setActionError("Couldn't remove it – tap to try again."); }
    finally { setBusy(null); }
  };

  /* ------------------------------ render ------------------------------ */
  const label = resume || loading ? null : stepLabel(step);
  const back = resume || loading ? undefined : backStep(step);
  const chosen: CollectOption | null = result && !result.needsConfirmation && !result.mismatch
    ? result.options.find(o => o.productId === result.selectedId) ?? null : null;
  const remaining = queue.items.length - queue.index - 1;

  const checkStep = (side: Side) => {
    const state = save[side];
    const word = side === "front" ? "Front" : "Back";
    return (
      <>
        <Photo shot={shots[side]} alt={`Your ${side} photo`} className="min-h-0 flex-1" />
        <div className="flex shrink-0 flex-col gap-3 landscape:w-80 landscape:justify-center">
          {state === "saved" ? (
            <p role="status" className="cam-ok flex min-h-14 items-center justify-center gap-2 text-2xl font-bold"><CheckCircle2 className="h-7 w-7" /> {word} saved</p>
          ) : state === "error" ? (
            <button type="button" className={`${bigBtn} border-2 border-destructive bg-destructive/20`} onClick={() => void looksGood(side)}>
              <TriangleAlert className="h-5 w-5" /> Couldn't save – tap to try again
            </button>
          ) : (
            <>
              <h1 className="text-center font-display text-2xl font-bold">{words.check}</h1>
              <button type="button" className={primaryBtn} disabled={state === "saving"} onClick={() => void looksGood(side)}>
                {state === "saving" ? <><Loader2 className="h-5 w-5 animate-spin" /> Saving…</> : <><Check className="h-5 w-5" /> Looks good</>}
              </button>
            </>
          )}
          {state !== "saved" && (
            <button type="button" className={quietBtn} disabled={state === "saving"} onClick={() => setStep(side)}>
              <RefreshCw className="h-5 w-5" /> Retake
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="cam-surface fixed inset-x-0 top-0 z-40 flex h-[100dvh] select-none flex-col overflow-hidden touch-manipulation"
      style={{ paddingTop: "max(1rem, var(--sat))", paddingBottom: "max(1rem, var(--sab))", paddingLeft: "var(--sal)", paddingRight: "var(--sar)" }}>
      {/* Top bar: step, flash, close */}
      <div className="relative z-30 flex shrink-0 items-center justify-between gap-3 px-4 pb-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold" aria-live="polite">{label ?? "Add to collection"}</p>
          {queue.items.length > 1 && !resume && <p className="cam-muted text-sm">Card {queue.index + 1} of {queue.items.length}</p>}
        </div>
        <div className="flex items-center gap-2">
          {cameraStep && cam === "live" && torchCap && (
            <button type="button" aria-label={torchOn ? "Turn flash off" : "Turn flash on"} onClick={toggleTorch} className="cam-glass flex h-14 w-14 items-center justify-center rounded-full">
              {torchOn ? <Zap className="h-6 w-6" /> : <ZapOff className="h-6 w-6" />}
            </button>
          )}
          <button type="button" aria-label="Help" onClick={() => tutorial.setOpen(true)} className="cam-glass flex h-14 w-14 items-center justify-center rounded-full"><HelpCircle className="h-6 w-6" /></button>
          <button type="button" aria-label="Close" onClick={close} className="cam-glass flex h-14 w-14 items-center justify-center rounded-full"><X className="h-6 w-6" /></button>
        </div>
      </div>

      <main className="flex min-h-0 flex-1 flex-col gap-4 px-4 landscape:flex-row landscape:items-stretch">
        {/* The camera stays mounted so the back photo starts instantly. */}
        <div className={cameraStep ? "pointer-events-none relative min-h-0 flex-1 touch-none overflow-hidden rounded-2xl bg-[hsl(var(--cam-fg)/0.06)]" : "hidden"}>
          <video ref={videoRef} autoPlay playsInline muted className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          {cam === "live" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
              <div className="aspect-[63/88] h-[78%] max-w-full rounded-2xl border-4 border-dashed border-[hsl(var(--cam-fg)/0.85)]" aria-hidden />
            </div>
          )}
          {cam === "starting" && <p className="absolute inset-0 flex items-center justify-center gap-2 text-lg"><Loader2 className="h-5 w-5 animate-spin" /> Opening the camera…</p>}
          {cam === "blocked" && (
            <p role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center text-lg">
              {camIssue === "denied" ? "Camera is blocked. Open Settings > Safari (or Chrome) > Camera and choose Allow, then come back."
                : camIssue === "none" ? "No camera found."
                : "We can't open the camera here. Tap the button to use your phone's camera."}
            </p>
          )}
        </div>

        {loading ? (
          <p className="flex flex-1 items-center justify-center gap-2 text-lg"><Loader2 className="h-5 w-5 animate-spin" /> Loading…</p>
        ) : resume ? (
          <>
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
              <Photo shot={resume.front ? { blob: null, url: resume.front } : null} alt="Saved front photo" />
              <Photo shot={resume.back ? { blob: null, url: resume.back } : null} alt="Saved back photo" />
            </div>
            <div className="flex shrink-0 flex-col gap-3 landscape:w-80 landscape:justify-center">
              <h1 className="text-center font-display text-3xl font-bold">Finish adding your card?</h1>
              <p className="cam-muted text-center text-lg">{resume.back ? "Both photos are saved." : "Your front photo is saved."}</p>
              {actionError && <p role="alert" className="text-center text-base text-destructive">{actionError}</p>}
              <button type="button" className={primaryBtn} disabled={busy !== null} onClick={continueDraft}>Continue</button>
              <button type="button" className={quietBtn} disabled={busy !== null} onClick={() => void startOver()}>
                {busy === "discard" ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Start over
              </button>
            </div>
          </>
        ) : step === "ready" ? (
          <>
            <div className="flex min-h-0 flex-1 items-center justify-center gap-6">
              <Sun className="h-20 w-20 text-yellow-300" aria-hidden />
              <div className="aspect-[63/88] h-40 rounded-xl border-4 border-[hsl(var(--cam-fg))]" aria-hidden />
            </div>
            <div className="flex shrink-0 flex-col gap-4 landscape:w-80 landscape:justify-center">
              {item?.name && <p className="cam-muted text-center text-base">Adding: {cleanCardName(item.name)}</p>}
              <h1 className="text-center font-display text-2xl font-bold">{words.ready}</h1>
              <button type="button" className={primaryBtn} onClick={() => { void startCamera(); setStep("front"); }}>I'm ready</button>
              <button type="button" className={quietBtn} aria-pressed={isSlab} onClick={() => setIsSlab(v => !v)}>
                {isSlab ? <><Check className="h-5 w-5" /> It's a graded slab</> : "It's a graded slab"}
              </button>
            </div>
          </>
        ) : cameraStep ? (
          <div className="flex shrink-0 flex-col items-center gap-3 landscape:w-80 landscape:justify-center">
            {notice && <p role="alert" className="rounded-2xl bg-destructive/25 px-4 py-3 text-center text-lg font-semibold">{notice}</p>}
            {preparing && <p role="status" className="flex min-h-14 items-center justify-center gap-3 text-2xl font-bold"><Loader2 className="h-6 w-6 animate-spin" /> Getting your photo ready...</p>}
            {!preparing && <h1 className="text-center font-display text-2xl font-bold">{notice === EDGES_TEXT ? "Retake the photo." : step === "front" ? words.front : words.back}</h1>}
            <button type="button" aria-label={notice === EDGES_TEXT ? "Retake" : step === "front" ? "Take front photo" : "Take back photo"} disabled={cam === "starting" || preparing}
              onClick={() => void takePhoto(step as Side)}
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[hsl(var(--cam-fg))] disabled:opacity-40">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[hsl(var(--cam-fg))]"><Camera className="h-7 w-7 text-[hsl(var(--cam-bg))]" /></span>
            </button>
          </div>
        ) : step === "checkFront" ? checkStep("front")
          : step === "checkBack" ? checkStep("back")
          : step === "flip" ? (
            <>
              <div className="flex min-h-0 flex-1 items-center justify-center" style={{ perspective: 800 }}>
                <motion.div aria-hidden className="aspect-[63/88] h-48 rounded-xl border-4 border-[hsl(var(--cam-fg))] bg-[hsl(var(--cam-fg)/0.12)]"
                  animate={{ rotateY: [0, 180, 180, 0] }} transition={{ duration: 2.6, times: [0, 0.4, 0.75, 1], repeat: Infinity, ease: "easeInOut" }} />
              </div>
              <div className="flex shrink-0 flex-col gap-4 landscape:w-80 landscape:justify-center">
                <h1 className="text-center font-display text-3xl font-bold">{words.flip}</h1>
                <button type="button" className={primaryBtn} onClick={() => setStep("back")}>Done</button>
              </div>
            </>
          ) : step === "checking" ? (
            <>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
                <Photo shot={shots.front} alt="Front photo" />
                <Photo shot={shots.back} alt="Back photo" />
              </div>
              <div className="flex shrink-0 flex-col gap-3 landscape:w-80 landscape:justify-center">
                {checkError ? (
                  <>
                    <p role="alert" className="text-center text-xl font-semibold">{checkError}</p>
                    <button type="button" className={primaryBtn} onClick={() => draft && void runChecks(draft)}>Try again</button>
                  </>
                ) : (
                  <p role="status" className="flex min-h-14 items-center justify-center gap-3 text-2xl font-bold"><Loader2 className="h-6 w-6 animate-spin" /> Checking your photos...</p>
                )}
              </div>
            </>
          ) : step === "result" && result ? (
            <>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
                <Photo shot={shots.front} alt="Front photo" />
                <Photo shot={shots.back} alt="Back photo" />
              </div>
              <div className="flex max-h-[60%] shrink-0 flex-col gap-3 overflow-y-auto landscape:max-h-none landscape:w-96 landscape:justify-center">
                {result.duplicateCardId ? (
                  <>
                    <h1 className="text-center font-display text-2xl font-bold">{DUPLICATE_SLAB_TEXT}</h1>
                    {result.slab && <p className="cam-muted text-center text-lg">{slabTitle(result.slab)} · Cert {result.slab.cert_number}</p>}
                    <button type="button" className={primaryBtn} onClick={() => navigate(`/card/${result.duplicateCardId}`)}>Open the card</button>
                    <button type="button" className={quietBtn} onClick={nextCard}>Add another card</button>
                  </>
                ) : chosen && !pickOpen ? (
                  <>
                    <div className="text-center">
                      <h1 className="font-display text-3xl font-bold">{cleanCardName(chosen.name)}</h1>
                      <p className="cam-muted mt-1 text-lg">{[chosen.set, numberOfTotal(chosen.number, result.printed?.set_total)].filter(Boolean).join(" · ")}</p>
                      <span className="mt-2 inline-block rounded-full bg-[hsl(var(--cam-fg))] px-4 py-1 text-base font-semibold text-[hsl(var(--cam-bg))]">{chosen.finish}</span>
                    </div>
                    {result.slab && (
                      <div className="cam-glass rounded-2xl px-4 py-3 text-center" data-testid="slab-info">
                        <p className="text-xl font-bold">{slabTitle(result.slab)}{result.slab.grade_words ? ` · ${result.slab.grade_words}` : ""}{result.slab.special ? ` · ${result.slab.special}` : ""}</p>
                        {result.slab.cert_number ? (
                          <>
                            <p className="cam-muted mt-1 text-base">Cert {result.slab.cert_number}{result.slab.psa?.checked ? " · matches PSA's record" : ""}</p>
                            {result.slab.verify_url && SLAB_COMPANY_NAMES[result.slab.company] && (
                              <a href={result.slab.verify_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-12 items-center justify-center text-base font-semibold underline">
                                Verify on {SLAB_COMPANY_NAMES[result.slab.company]}</a>
                            )}
                          </>
                        ) : (
                          <>
                            <label htmlFor="cert" className="mt-2 block text-base">{CERT_ASK_TEXT}</label>
                            <div className="mt-2 flex gap-2">
                              <input id="cert" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={certInput} maxLength={14}
                                onChange={e => setCertInput(e.target.value.replace(/[^0-9A-Za-z]/g, ""))}
                                className="min-h-14 min-w-0 flex-1 select-text rounded-2xl bg-[hsl(var(--cam-fg))] px-4 text-center text-xl font-semibold tracking-widest text-[hsl(var(--cam-bg))]" />
                              <button type="button" className="cam-glass min-h-14 shrink-0 rounded-2xl px-5 text-lg font-semibold disabled:opacity-50"
                                disabled={busy !== null || !validCert(certInput)} onClick={() => void saveCert()}>
                                {busy === "cert" ? <Loader2 className="h-5 w-5 animate-spin" /> : "Save"}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    {result.warnings.map(w => <p key={w} className="rounded-2xl bg-yellow-400/20 px-4 py-3 text-center text-base">{w}</p>)}
                    {actionError && <p role="alert" className="text-center text-base text-destructive">{actionError}</p>}
                    <button type="button" className={primaryBtn} disabled={busy !== null} onClick={() => void addCard()}>
                      {busy === "add" ? <><Loader2 className="h-5 w-5 animate-spin" /> Adding…</> : "Add to my collection"}
                    </button>
                    {result.options.length > 1 && (
                      <button type="button" className={quietBtn} disabled={busy !== null} onClick={() => setPickOpen(true)}>Not the right finish?</button>
                    )}
                  </>
                ) : result.mismatch && !pickOpen ? (
                  <>
                    <h1 className="text-center font-display text-2xl font-bold">{result.message}</h1>
                    {item?.name && <p className="cam-muted text-center text-lg">You picked: {cleanCardName(item.name)}</p>}
                    {actionError && <p role="alert" className="text-center text-base text-destructive">{actionError}</p>}
                    <button type="button" className={primaryBtn} disabled={busy !== null} onClick={() => { setNotice(null); setStep("front"); }}>Retake the front</button>
                    <button type="button" className={quietBtn} disabled={busy !== null}
                      onClick={() => (result.selectedId ? void confirm(result.selectedId) : setPickOpen(true))}>
                      {busy === "confirm" ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Add the card in the photo
                    </button>
                  </>
                ) : (
                  <>
                    <h1 className="text-center font-display text-2xl font-bold">Which one is yours?</h1>
                    {actionError && <p role="alert" className="text-center text-base text-destructive">{actionError}</p>}
                    <ul className="space-y-2">
                      {result.options.map(o => (
                        <li key={o.productId}>
                          <button type="button" disabled={busy !== null} onClick={() => void confirm(o.productId)}
                            className="cam-glass flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left disabled:opacity-50">
                            <span className="min-w-0">
                              <span className="block truncate text-lg font-semibold">{cleanCardName(o.name)}</span>
                              <span className="cam-muted block truncate text-sm">{[o.set, o.number ? `#${o.number}` : ""].filter(Boolean).join(" · ")}</span>
                            </span>
                            <span className="shrink-0 rounded-full bg-[hsl(var(--cam-fg))] px-3 py-1 text-sm font-semibold text-[hsl(var(--cam-bg))]">{o.finish}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className={quietBtn} disabled={busy !== null} onClick={() => { setNotice(null); setPickOpen(false); setStep("front"); }}>Retake the front</button>
                  </>
                )}
              </div>
            </>
          ) : step === "added" ? (
            <>
              <div className="flex min-h-0 flex-1 items-center justify-center"><CheckCircle2 className="cam-ok h-28 w-28" aria-hidden /></div>
              <div className="flex shrink-0 flex-col gap-3 landscape:w-96 landscape:justify-center">
                <h1 className="text-center font-display text-2xl font-bold">
                  {addedText(isSlab, outcome)}
                </h1>
                <button type="button" className={primaryBtn} onClick={nextCard}>{remaining > 0 ? `Next card (${queue.index + 2} of ${queue.items.length})` : "Add another card"}</button>
                <button type="button" className={quietBtn} onClick={() => { writeQueue({ items: [], index: 0 }); navigate("/collection"); }}>See my collection</button>
                {cardId && outcome?.kind !== "studying" && (
                  <button type="button" className={quietBtn} onClick={() => navigate(`/card/${cardId}`)}>Open the card</button>
                )}
              </div>
            </>
          ) : null}
      </main>

      {back !== undefined && (
        <footer className="shrink-0 px-4 pt-3">
          <button type="button" className="cam-glass flex min-h-14 items-center gap-2 rounded-2xl px-5 text-lg font-semibold"
            onClick={() => (back === null ? close() : setStep(back))}><ArrowLeft className="h-5 w-5" /> Back</button>
        </footer>
      )}

      <ScanTutorial mode="collect" open={tutorial.open} onClose={() => tutorial.setOpen(false)} hidden={tutorial.hidden} onHidden={tutorial.setHidden}
        onMoreTips={() => { tutorial.setOpen(false); setHelpOpen(true); }} />
      <HelpSheet open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
