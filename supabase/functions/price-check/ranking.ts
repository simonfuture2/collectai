// Pure slab and language reading rules for price-check (no I/O). Matching lives in _shared/cardMatching.ts.
import { rungForGrade, type LadderKey } from "../_shared/pcValuation.ts";

export type Slab = { company?: string | null; grade?: string | number | null; label?: string | null; special?: string | null } | null | undefined;

/** Ladder rung for a slab read off the photo; null when not a slab or no matching rung. */
export function slabRung(slab: Slab): LadderKey | null {
  if (!slab?.company || slab.grade === null || slab.grade === undefined || slab.grade === "") return null;
  const r = rungForGrade(slab.company, slab.grade, slab.special || slab.label || null);
  return r === "ungraded" ? null : r;
}

export type Lang = "english" | "japanese" | "korean" | "other" | null;
export function normLanguage(l?: string | null): Lang {
  const s = String(l ?? "").toLowerCase().trim();
  if (!s) return null;
  if (s.startsWith("jap") || s === "jp" || s === "ja") return "japanese";
  if (s.startsWith("kor") || s === "kr" || s === "ko") return "korean";
  if (s.startsWith("eng") || s === "en") return "english";
  return "other";
}
