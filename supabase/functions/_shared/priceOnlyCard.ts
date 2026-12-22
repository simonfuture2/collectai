// Shared pure builder for the price-only card row. Never invents a price.
import { rungForGrade } from "./pcValuation.ts";
import type { SlabRead } from "./slabLabel.ts";
export type SavedCandidate = {
  productId: number; name: string; set?: string | null; number?: string | null;
  ladder?: Record<string, number> | null;
};

const parallelOf = (name: string) => name.match(/\[([^\]]+)\]/)?.[1] ?? null;
const cleanName = (name: string) => name.replace(/\[[^\]]*\]/g, "").replace(/#\s*[\w-]+/, "").replace(/\s+/g, " ").trim();

export function priceOnlyCardRow(
  userId: string, imagePath: string, c: SavedCandidate | null,
  reading: { name?: string; set?: string | null; number?: string | null; year?: string | null; variant?: string | null },
  nowIso: string,
  scanPurpose: "collection" | "insight" = "collection",
) {
  const raw = Number(c?.ladder?.ungraded);
  const ungraded = Number.isFinite(raw) && raw > 0 ? raw : null;
  return {
    user_id: userId,
    image_url: imagePath,
    scan_purpose: scanPurpose,
    item_type: "card",
    analysis_depth: "price_only",
    analysis_status: "complete",
    card_name: (c ? cleanName(c.name) : "") || reading.name || "Unidentified card",
    card_set: c?.set ?? reading.set ?? null,
    card_number: c?.number ?? reading.number ?? null,
    card_year: reading.year || null,
    variant: (c ? parallelOf(c.name) : null) ?? (reading.variant || null),
    pricecharting_id: c?.productId ?? null,
    pc_prices: c?.ladder ?? null,
    pc_synced_at: nowIso,
    estimated_value_low: ungraded,
    estimated_value_high: ungraded,
    ai_analysis: { valuationSource: "pricecharting", note: "Price only" },
  };
}

/**
 * Extra card fields for a graded slab: the grade comes from the label (never an estimate) and the value
 * only from the price list's rung for that grade; no rung price means no value, never the raw price.
 */
export function slabCardFields(slab: SlabRead, ladder: Record<string, number> | null | undefined, analysis: Record<string, unknown>, nowIso: string) {
  const grade = Number(slab.grade);
  const read = !!slab.grade && Number.isFinite(grade);
  const found = read ? rungForGrade(slab.company, slab.grade, slab.special) : null;
  const rung = found && found !== "ungraded" ? found : null;
  const v = rung ? Number(ladder?.[rung]) : NaN;
  const value = Number.isFinite(v) && v > 0 ? v : null;
  const label = [slab.grade_words, slab.grade, slab.special].filter(Boolean).join(" ");
  const company = slab.company === "other" ? null : slab.company;
  return {
    is_graded: true,
    grading_company: company,
    grade: read ? slab.grade : null,
    grade_special: slab.special || null,
    cert_number: slab.cert_number || null,
    cert_verified: !!slab.psa?.checked && !!slab.cert_number,
    grading_cert_number: slab.cert_number || null,
    grade_numeric: read ? grade : null,
    condition_grade: [company, label].filter(Boolean).join(" ") || null,
    estimated_value_low: value,
    estimated_value_high: value,
    authentication_data: { source: "slab_label", label: slab, psa_checked: !!slab.psa?.checked, scanned_at: nowIso },
    ai_analysis: { ...analysis, ...(rung ? { pcRung: rung } : {}), ...(read ? { confirmedGrade: { company, grade_numeric: grade, label, cert_number: slab.cert_number || null } } : {}) },
  };
}
