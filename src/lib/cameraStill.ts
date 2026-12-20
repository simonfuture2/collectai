// Shared camera rules for the scan screens: rear camera at the highest picture the device offers,
// continuous focus where it can be set, and one full-size still per shutter tap.

/** Rear camera; asks for 4K and lets the device fall back to its best (1920x1080 or higher on current phones and tablets). */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: { facingMode: "environment", width: { ideal: 3840 }, height: { ideal: 2160 } },
  audio: false,
};

/** Constraint that turns continuous focus on, or null when the camera doesn't offer the setting (iOS focuses by itself). */
export function focusConstraint(caps: { focusMode?: unknown } | null | undefined): MediaTrackConstraints | null {
  const modes = caps?.focusMode;
  if (!Array.isArray(modes) || !modes.includes("continuous")) return null;
  return { advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] };
}

export async function enableContinuousFocus(track: MediaStreamTrack | undefined): Promise<boolean> {
  const c = focusConstraint(track?.getCapabilities?.() as { focusMode?: unknown } | undefined);
  if (!track || !c) return false;
  try { await track.applyConstraints(c); return true; } catch { return false; }
}

/** True when two pictures have the same shape (within 2%), so points on one map straight onto the other. */
export function sameShape(aw: number, ah: number, bw: number, bh: number): boolean {
  if (!aw || !ah || !bw || !bh) return false;
  return Math.abs(aw / ah - bw / bh) / (bw / bh) <= 0.02;
}

/** A camera photo is used only when it is at least as large as the live picture (and the same shape, when a crop depends on it). */
export function usePhoto(photo: { w: number; h: number }, video: { w: number; h: number }, mustMatch: boolean): boolean {
  if (photo.w * photo.h < video.w * video.h) return false;
  return !mustMatch || sameShape(photo.w, photo.h, video.w, video.h);
}

const PHOTO_TIMEOUT_MS = 2500;

/**
 * One full-size still. Uses the camera's photo mode where the browser has one (Android Chrome);
 * otherwise, and on iPad/iPhone Safari, the full-size live picture. `mustMatchVideo` keeps the
 * still the same shape as the live picture, for callers that crop with points found on it.
 */
export async function takeStill(track: MediaStreamTrack | undefined, video: HTMLVideoElement, mustMatchVideo = false): Promise<HTMLCanvasElement | null> {
  if (!video.videoWidth) return null;
  const out = document.createElement("canvas");
  const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> } }).ImageCapture;
  if (IC && track?.readyState === "live") {
    try {
      const blob = await Promise.race([
        new IC(track).takePhoto(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("photo timeout")), PHOTO_TIMEOUT_MS)),
      ]);
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
      const ok = usePhoto({ w: bmp.width, h: bmp.height }, { w: video.videoWidth, h: video.videoHeight }, mustMatchVideo);
      if (ok) { out.width = bmp.width; out.height = bmp.height; out.getContext("2d")!.drawImage(bmp, 0, 0); }
      bmp.close();
      if (ok) return out;
    } catch { /* fall through to the live picture */ }
  }
  out.width = video.videoWidth; out.height = video.videoHeight;
  out.getContext("2d")!.drawImage(video, 0, 0);
  return out;
}
