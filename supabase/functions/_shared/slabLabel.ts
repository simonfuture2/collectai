// Graded slab label rules shared by price-check, verify-collect-photos and collect-add.
// Pure (no Deno/browser APIs) so the edge functions, the app and the tests share them.
import { finishOf } from "./cardMatching.ts";

export { finishOf };

export const SLAB_COMPANIES = ["PSA", "BGS", "CGC", "SGC", "TAG", "ACE", "other"] as const;
export type SlabCompany = (typeof SLAB_COMPANIES)[number];

export type SlabRead = {
  company: SlabCompany; grade: string; grade_words: string; special: string;
  /** Blank whenever any digit was unclear; `cert_partial` then carries the digits that were read. */
  cert_number: string; cert_partial: string;
  label_lines: string[]; label_year: string; label_set: string; label_name: string; label_number: string; label_variant: string;
  /** Same as `special`; kept for screens and price rungs that read the older field. */
  label: string;
  /** Filled by the PSA cert check when it ran. */
  psa?: { checked: boolean; mismatches: string[] };
};

export const SLAB_PROMPT = `
- image_type slab_front = a card sealed in a hard plastic grading case with a label at the top. For a slab, fill card.slab from the LABEL only, exactly as printed:
  {"company":"PSA|BGS|CGC|SGC|TAG|ACE|other","grade":"8","grade_words":"NM-MT","special":"","cert_number":"","cert_partial":"","label_lines":[],"label_year":"","label_set":"","label_name":"","label_number":"","label_variant":""}
  - grade: the number as printed, including halves such as "8.5". grade_words: the words next to it as printed (e.g. "NM-MT", "GEM MT"), or "".
  - special: "" or "Pristine", "Black Label", "Gem Mint", or a qualifier such as "OC".
  - cert_number: the certification number, digits exactly as printed. If ANY digit is unclear, leave cert_number "" and put only the digits you could read, in order, in cert_partial. Never guess a digit.
  - label_lines: every line of text on the label, top to bottom, as printed.
  - label_year, label_set, label_name, label_number: the year, set, card name and card number as the label prints them (name without finish words, number without "#"). When the label joins name and finish with a hyphen, split them: "CHARIZARD-HOLO" is label_name "CHARIZARD", label_variant "HOLO"; "DRAGONITE EX-HOLO" is label_name "DRAGONITE EX", label_variant "EX-HOLO".
  - label_variant: finish and edition words on the label, e.g. "HOLO", "EX-HOLO", "REV.HOLO", "1ST EDITION", or "".
  - For a slab, the label decides what the card is. Still fill card.name, collector_number and the other card fields from the card itself where you can read them.
- card.slab is null for anything that is not a slab.`;

const str = { type: "string" };
export const SLAB_SCHEMA_PROPS = {
  company: { type: "string", enum: [...SLAB_COMPANIES] }, grade: str, grade_words: str, special: str, cert_number: str, cert_partial: str,
  label_lines: { type: "array", items: str }, label_year: str, label_set: str, label_name: str, label_number: str, label_variant: str,
};
export const SLAB_SCHEMA_REQUIRED = Object.keys(SLAB_SCHEMA_PROPS);

const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const certChars = (v: unknown) => text(v).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
/** A cert number the user or the label can give: 4 to 14 letters or digits. */
export const validCert = (v: unknown) => /^[A-Za-z0-9\s-]+$/.test(text(v)) && /^[A-Z0-9]{4,14}$/.test(certChars(v));
export const cleanCert = (v: unknown) => (validCert(v) ? certChars(v) : "");

export function normalizeCompany(v: unknown): SlabCompany | null {
  const s = text(v).toUpperCase();
  if (!s) return null;
  if (s === "BECKETT") return "BGS";
  return (SLAB_COMPANIES as readonly string[]).includes(s) ? (s as SlabCompany) : "other";
}

/** "8", "8.5", "10": whole or half grades from 1 to 10; anything else is "not read". */
export function normalizeGrade(v: unknown): string {
  const m = text(v).match(/^(\d{1,2})(\.5)?$/);
  if (!m) return "";
  const n = Number(m[0]);
  return n >= 1 && n <= 10 ? String(n) : "";
}

/** One trusted shape from whatever the photo read returned; null when there is no slab. */
// deno-lint-ignore no-explicit-any
export function normalizeSlab(raw: any): SlabRead | null {
  if (!raw || typeof raw !== "object") return null;
  const company = normalizeCompany(raw.company);
  if (!company) return null;
  const special = text(raw.special) || text(raw.label);
  const cert_number = cleanCert(raw.cert_number);
  // A cert with a placeholder such as "12?45678" is an unclear read: keep its digits only as the pre-fill.
  const partial = certChars(raw.cert_partial) || (cert_number ? "" : certChars(raw.cert_number));
  const slab: SlabRead = {
    company, grade: normalizeGrade(raw.grade), grade_words: text(raw.grade_words), special,
    cert_number, cert_partial: cert_number ? "" : partial.slice(0, 14),
    label_lines: Array.isArray(raw.label_lines) ? raw.label_lines.map(text).filter(Boolean).slice(0, 12) : [],
    label_year: text(raw.label_year), label_set: text(raw.label_set), label_name: text(raw.label_name),
    label_number: text(raw.label_number).replace(/^#\s*/, ""), label_variant: text(raw.label_variant), label: special,
  };
  if (raw.psa && typeof raw.psa === "object") slab.psa = { checked: !!raw.psa.checked, mismatches: Array.isArray(raw.psa.mismatches) ? raw.psa.mismatches.map(String) : [] };
  return slab;
}

export type LabelFinish = { finish: "Holo" | "Reverse Holo" | null; firstEdition: boolean; display: string | null; wanted: string[] };

/** Finish and edition printed on the label: HOLO, EX-HOLO, REV.HOLO, 1ST EDITION. */
export function labelFinish(slab: Pick<SlabRead, "label_variant" | "label_lines"> | null | undefined): LabelFinish {
  const t = [slab?.label_variant ?? "", ...(slab?.label_lines ?? [])].join(" ").toUpperCase();
  const reverse = /\bREV(ERSE)?\b\.?[\s-]*(HOLO|FOIL)/.test(t);
  const holo = !reverse && /(HOLO|FOIL)/.test(t.replace(/NON[\s-]*HOLO(FOIL)?/g, " "));
  const finish = reverse ? "Reverse Holo" : holo ? "Holo" : null;
  const firstEdition = /\b(1ST|FIRST)\s*ED(ITION)?\b/.test(t);
  const display = firstEdition ? `1st Edition${finish ? ` ${finish}` : ""}` : finish;
  const wanted = firstEdition ? [...(finish ? [`1st edition ${finish.toLowerCase()}`] : []), "1st edition"] : finish ? [finish.toLowerCase()] : [];
  return { finish, firstEdition, display, wanted };
}

type Printed = { name?: string | null; collector_number?: string | null; number?: string | null; set?: string | null; year?: string | null; variant?: string | null };

/** The label comes first, the card image second: name, number, year, set and variant. */
export function labelReading<T extends Printed>(card: T, slab: SlabRead | null | undefined): T {
  if (!slab) return card;
  const f = labelFinish(slab);
  return {
    ...card,
    name: slab.label_name || card.name || "",
    collector_number: slab.label_number || card.collector_number || card.number || "",
    set: slab.label_set || card.set || "",
    year: slab.label_year || card.year || "",
    variant: f.wanted[0] ?? card.variant ?? "",
  };
}

/**
 * Which listed option the label points at. A label that says HOLO with no "[Holo]" entry in the list
 * means the single unmarked entry is the holo card (the list leaves holo-only cards unmarked).
 */
export function pickSlabOption<T extends { productId: number; name: string }>(options: T[], slab: SlabRead | null | undefined): T | null {
  const f = labelFinish(slab);
  const finishes = options.map(o => finishOf(o.name).toLowerCase());
  for (const w of f.wanted) { const i = finishes.indexOf(w); if (i >= 0) return options[i]; }
  if (f.finish === "Holo" && !f.firstEdition && !finishes.includes("holo")) {
    const plain = options.filter((_, i) => finishes[i] === "normal");
    if (plain.length === 1) return plain[0];
  }
  return null;
}

/** The finish shown for a slab's chosen entry: the label's words win over an unmarked list entry. */
export const slabFinishLabel = (listed: string, slab: SlabRead | null | undefined): string =>
  (listed === "Normal" ? labelFinish(slab).display : null) ?? listed;

export const SLAB_COMPANY_NAMES: Record<string, string> = { PSA: "PSA", BGS: "Beckett", CGC: "CGC", SGC: "SGC", TAG: "TAG", ACE: "ACE" };
/** The company's own cert lookup page; null when there is none we know. */
export function certLookupUrl(company: unknown, cert: unknown): string | null {
  const c = encodeURIComponent(cleanCert(cert));
  switch (normalizeCompany(company)) {
    case "PSA": return c ? `https://www.psacard.com/cert/${c}` : "https://www.psacard.com/cert";
    case "BGS": return "https://www.beckett.com/grading/card-lookup";
    case "CGC": return c ? `https://www.cgccards.com/certlookup/${c}/` : "https://www.cgccards.com/certlookup/";
    case "SGC": return "https://www.gosgc.com/card-grading/cert-code-lookup";
    case "TAG": return c ? `https://my.taggrading.com/card/${c}` : "https://my.taggrading.com/";
    case "ACE": return "https://acegrading.com/cert-check";
    default: return null;
  }
}

export const DUPLICATE_SLAB_TEXT = "This slab is already in your collection";
export const CERT_ASK_TEXT = "I couldn't read every digit. Type the cert number from the label.";
export const slabTitle = (s: Pick<SlabRead, "company" | "grade"> | null | undefined) =>
  s ? `${s.company === "other" ? "Graded" : s.company}${s.grade ? ` ${s.grade}` : ""}` : "";

/** Grade badge for a slab: "PSA 8 · NM-MT", with "Black Label" / "Pristine" when the label says so. */
export const slabBadge = (s: Pick<SlabRead, "company" | "grade" | "grade_words" | "special"> | null | undefined) =>
  s ? [slabTitle(s), s.grade_words, s.special].filter(Boolean).join(" · ") : "";
/** "Cert #12345678", plus "Verified by PSA" only when the company's own record confirmed it. */
export const certLine = (s: Pick<SlabRead, "company" | "cert_number" | "psa"> | null | undefined) =>
  !s?.cert_number ? "" : `Cert #${s.cert_number}${s.psa?.checked ? ` · Verified by ${SLAB_COMPANY_NAMES[s.company] ?? s.company}` : ""}`;
/** Shown instead of a price when the price list has nothing for this exact grade. Never another grade's price. */
export const noSalesText = (s: Pick<SlabRead, "company" | "grade"> | null | undefined) => `No recent sales for ${slabTitle(s) || "this grade"}`;
/** eBay sold search for this exact slab: name + number + "PSA 8". */
export const slabSoldQuery = (name: string, number: string | null | undefined, s: Pick<SlabRead, "company" | "grade"> | null | undefined) =>
  [name, number, slabTitle(s)].map(v => String(v ?? "").trim()).filter(Boolean).join(" ");
/** The label gave us the card and the grade; when it did not, the user is asked which card it is. */
export const slabLabelRead = (s: Pick<SlabRead, "label_name" | "grade"> | null | undefined) => !!(s?.label_name && s.grade);

/** What PSA's public cert record gives us (their field names). */
export type PsaRecord = { CertNumber?: string; Year?: string; Brand?: string; CardNumber?: string; Subject?: string; Variety?: string; CardGrade?: string; GradeDescription?: string };

const loose = (v: unknown) => text(v).toLowerCase().replace(/[^a-z0-9]+/g, "");
/** "NM-MT 8" / "GEM MT 10" → { grade: "8", words: "NM-MT" }. */
export function psaGrade(rec: PsaRecord): { grade: string; words: string } {
  const src = text(rec.CardGrade) || text(rec.GradeDescription);
  const m = src.match(/(\d{1,2}(?:\.5)?)\s*$/);
  return { grade: normalizeGrade(m?.[1] ?? ""), words: m ? src.slice(0, m.index).trim() : "" };
}

/** PSA's record wins over what was read; every field that disagreed is listed so it can be logged. */
export function mergePsaRecord(slab: SlabRead, rec: PsaRecord): { slab: SlabRead; mismatches: string[] } {
  const g = psaGrade(rec);
  const pairs: [keyof SlabRead, string][] = [
    ["grade", g.grade], ["label_name", text(rec.Subject)], ["label_number", text(rec.CardNumber).replace(/^#\s*/, "")],
    ["label_year", text(rec.Year)], ["label_set", text(rec.Brand)], ["label_variant", text(rec.Variety)],
  ];
  const next: SlabRead = { ...slab };
  const mismatches: string[] = [];
  for (const [key, value] of pairs) {
    if (!value) continue; // PSA has nothing for this field: keep what was read
    const read = String(slab[key] ?? "");
    if (read && loose(read) !== loose(value)) mismatches.push(`${key}: read "${read}", PSA "${value}"`);
    // deno-lint-ignore no-explicit-any
    (next as any)[key] = value;
  }
  if (g.grade && g.words) next.grade_words = g.words;
  next.psa = { checked: true, mismatches };
  return { slab: next, mismatches };
}
