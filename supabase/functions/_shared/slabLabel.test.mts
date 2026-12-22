import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSlab, labelFinish, labelReading, pickSlabOption, slabFinishLabel, certLookupUrl, mergePsaRecord, psaGrade, validCert, slabTitle, SLAB_PROMPT,
} from "./slabLabel.ts";
import { classifyScan, scanSchema, SCAN_PROMPT } from "./scanRejection.ts";
import { verifyPair, CASE_WARNING, readyToAdd } from "./collectVerify.ts";
import { slabCardFields } from "./priceOnlyCard.ts";
import { knownGradeOf, billingFor } from "../reanalyze-card/rules.ts";

const dragonite = { company: "PSA", grade: "8", grade_words: "NM-MT", special: "", cert_number: "12345678", cert_partial: "",
  label_lines: ["2003 POKEMON EX DRAGON", "DRAGONITE EX-HOLO", "#90", "NM-MT 8", "12345678"],
  label_year: "2003", label_set: "POKEMON EX DRAGON", label_name: "DRAGONITE EX", label_number: "#90", label_variant: "EX-HOLO" };

test("the label is read into one trusted shape", () => {
  const s = normalizeSlab(dragonite)!;
  assert.equal(s.company, "PSA"); assert.equal(s.grade, "8"); assert.equal(s.label_number, "90"); assert.equal(s.cert_number, "12345678");
  assert.equal(normalizeSlab({ company: "Beckett", grade: "9.5", special: "Black Label" })!.company, "BGS");
  assert.equal(normalizeSlab({ company: "BGS", grade: "9.5" })!.grade, "9.5");
  assert.equal(normalizeSlab({ company: "Some Grader", grade: "8" })!.company, "other");
  assert.equal(normalizeSlab({ company: "PSA", grade: "eleven" })!.grade, "");
  assert.equal(normalizeSlab(null), null);
  assert.equal(slabTitle(normalizeSlab(dragonite)), "PSA 8");
});

test("an unclear cert stays blank and keeps only the digits that were read", () => {
  const s = normalizeSlab({ ...dragonite, cert_number: "", cert_partial: "1234 67" })!;
  assert.equal(s.cert_number, ""); assert.equal(s.cert_partial, "123467");
  const q = normalizeSlab({ ...dragonite, cert_number: "12?45678" })!;
  assert.equal(q.cert_number, ""); assert.equal(q.cert_partial, "1245678");
  assert.equal(validCert("12"), false); assert.equal(validCert("0012345678"), true);
  assert.match(SLAB_PROMPT, /If ANY digit is unclear, leave cert_number ""/);
});

test("label words set the finish and the edition", () => {
  assert.equal(labelFinish({ label_variant: "EX-HOLO", label_lines: [] }).display, "Holo");
  assert.equal(labelFinish({ label_variant: "HOLO", label_lines: [] }).finish, "Holo");
  assert.equal(labelFinish({ label_variant: "REV.HOLO", label_lines: [] }).finish, "Reverse Holo");
  assert.equal(labelFinish({ label_variant: "", label_lines: ["CHARIZARD-REVERSE FOIL"] }).finish, "Reverse Holo");
  assert.deepEqual(labelFinish({ label_variant: "1ST EDITION", label_lines: ["CHARIZARD-HOLO"] }).wanted, ["1st edition holo", "1st edition"]);
  assert.equal(labelFinish({ label_variant: "1ST EDITION", label_lines: [] }).display, "1st Edition");
  assert.equal(labelFinish({ label_variant: "", label_lines: ["PIKACHU"] }).display, null);
  assert.equal(labelFinish({ label_variant: "NON-HOLO", label_lines: [] }).finish, null);
});

test("the label decides the card, the card image fills the gaps", () => {
  const image = { game: "pokemon", name: "Dragonite", collector_number: "", set: "", variant: "normal", language: "english" };
  const r = labelReading(image, normalizeSlab(dragonite));
  assert.equal(r.name, "DRAGONITE EX"); assert.equal(r.collector_number, "90"); assert.equal(r.set, "POKEMON EX DRAGON"); assert.equal(r.variant, "holo");
  const bare = labelReading({ ...image, collector_number: "90" }, normalizeSlab({ company: "CGC", grade: "9" }));
  assert.equal(bare.name, "Dragonite"); assert.equal(bare.collector_number, "90"); assert.equal(bare.variant, "normal");
  assert.equal(labelReading(image, null), image);
});

test("Dragonite EX #90 with an EX-HOLO label never shows Normal", () => {
  const slab = normalizeSlab(dragonite);
  const options = [{ productId: 849469, name: "Dragonite EX #90" }];
  assert.equal(pickSlabOption(options, slab)?.productId, 849469);
  assert.equal(slabFinishLabel("Normal", slab), "Holo");
  assert.equal(slabFinishLabel("Reverse Holo", slab), "Reverse Holo");
  assert.equal(slabFinishLabel("Normal", normalizeSlab({ company: "PSA", grade: "8" })), "Normal");
});

test("the label picks the listed finish and never guesses between two", () => {
  const holo = normalizeSlab({ ...dragonite, label_variant: "HOLO" });
  const list = [{ productId: 1, name: "Pikachu #58" }, { productId: 2, name: "Pikachu [Holo] #58" }, { productId: 3, name: "Pikachu [Reverse Holo] #58" }];
  assert.equal(pickSlabOption(list, holo)?.productId, 2);
  assert.equal(pickSlabOption(list, normalizeSlab({ ...dragonite, label_variant: "REV.HOLO", label_lines: [] }))?.productId, 3);
  assert.equal(pickSlabOption([{ productId: 1, name: "Charizard #4" }, { productId: 2, name: "Charizard [1st Edition] #4" }],
    normalizeSlab({ ...dragonite, label_variant: "1ST EDITION", label_lines: ["CHARIZARD-HOLO"] }))?.productId, 2);
  assert.equal(pickSlabOption([{ productId: 1, name: "Charizard #4" }], normalizeSlab({ ...dragonite, label_variant: "1ST EDITION", label_lines: [] })), null);
  assert.equal(pickSlabOption([{ productId: 1, name: "A #1" }, { productId: 2, name: "A [Shadowless] #1" }], normalizeSlab({ company: "PSA", grade: "8" })), null);
});

test("each company links to its own cert lookup", () => {
  assert.equal(certLookupUrl("PSA", "12345678"), "https://www.psacard.com/cert/12345678");
  assert.equal(certLookupUrl("CGC", "4012345678"), "https://www.cgccards.com/certlookup/4012345678/");
  assert.match(certLookupUrl("BGS", "1")!, /beckett\.com/);
  assert.equal(certLookupUrl("other", "12345"), null);
});

test("PSA's record wins and every difference is listed", () => {
  const read = normalizeSlab({ ...dragonite, grade: "9", label_name: "DRAGONITE" })!;
  const { slab, mismatches } = mergePsaRecord(read, { CertNumber: "12345678", Year: "2003", Brand: "POKEMON EX DRAGON", CardNumber: "90", Subject: "DRAGONITE EX", Variety: "HOLO", CardGrade: "NM-MT 8" });
  assert.equal(slab.grade, "8"); assert.equal(slab.grade_words, "NM-MT"); assert.equal(slab.label_name, "DRAGONITE EX"); assert.equal(slab.label_variant, "HOLO");
  assert.equal(slab.psa?.checked, true);
  assert.equal(mismatches.length, 3); assert.match(mismatches[0], /grade: read "9", PSA "8"/);
  assert.deepEqual(psaGrade({ CardGrade: "GEM MT 10" }), { grade: "10", words: "GEM MT" });
  const same = mergePsaRecord(normalizeSlab(dragonite)!, { Year: "2003", CardNumber: "90", Subject: "Dragonite ex", CardGrade: "NM-MT 8" });
  assert.deepEqual(same.mismatches, []); assert.equal(same.slab.label_variant, "EX-HOLO");
});

test("a slab front is read from its label, both scan routes ask for the label", () => {
  const ok = { blurry: false, glare_on_text: false, card_cut_off: false, too_dark: false };
  const v = classifyScan({ image_type: "slab_front", quality: ok, readable: true, card: { game: "pokemon", name: "", collector_number: "", slab: dragonite } });
  assert.equal(v.rejected, false); assert.equal(v.card?.name, "DRAGONITE EX"); assert.equal(v.card?.slab.label_variant, "EX-HOLO");
  assert.equal(classifyScan({ image_type: "card_front", quality: ok, readable: true, card: { game: "pokemon", name: "Pikachu", slab: dragonite } }).card?.slab, null);
  assert.match(SCAN_PROMPT, /hard plastic grading case with a label at the top/);
  for (const d of ["google", "json_schema"] as const) {
    // deno-lint-ignore no-explicit-any
    const slab = (scanSchema(d) as any).properties.card.properties.slab;
    for (const k of ["company", "grade", "grade_words", "special", "cert_number", "label_lines", "label_year", "label_set", "label_name", "label_number", "label_variant"]) assert.ok(slab.properties[k], k);
  }
});

test("Add to Collection accepts a slab front and back and gives no case advice", () => {
  const q = { blurry: false, glare_on_text: false, card_cut_off: false, too_dark: false };
  const front = { image_type: "slab_front", quality: q, readable: true, corners_visible: true, heavy_glare: false, holder: "slab", standard_card_shape: false, back_game: "",
    card: { game: "pokemon", name: "Dragonite ex", collector_number: "90", slab: dragonite } };
  const back = { image_type: "slab_back", quality: q, readable: false, card: null, corners_visible: true, heavy_glare: false, holder: "slab", standard_card_shape: false, back_game: "pokemon" };
  const v = verifyPair(front, back);
  assert.equal(v.ok, true); assert.deepEqual(v.warnings, []); assert.equal(v.card?.slab.grade, "8");
  assert.equal(verifyPair(front, { ...back, image_type: "card_back", holder: "none" }).message, "The back photo doesn't show the back of the slab. Let's take it again.");
  const raw = { ...front, image_type: "card_front", holder: "toploader", standard_card_shape: true, card: { ...front.card, slab: null } };
  assert.deepEqual(verifyPair(raw, { ...back, image_type: "card_back", holder: "none", standard_card_shape: true }).warnings, [CASE_WARNING]);
});

test("a slab already owned can't be added again", () => {
  const r = { ok: true, needsConfirmation: false, mismatch: false, options: [{ productId: 5, name: "A", set: null, number: null, finish: "Holo", ladder: {} }] };
  assert.equal(readyToAdd(r, 5), true);
  assert.equal(readyToAdd({ ...r, duplicateCardId: "abc" }, 5), false);
});

test("a slab is saved with its label grade and only its own grade's list price", () => {
  const f = slabCardFields(normalizeSlab(dragonite)!, { ungraded: 239.18, grade8: 900 }, { note: "Price only" }, "2026-12-22T00:00:00Z") as Record<string, any>;
  assert.equal(f.grading_company, "PSA"); assert.equal(f.grade_numeric, 8); assert.equal(f.grading_cert_number, "12345678");
  assert.equal(f.condition_grade, "PSA NM-MT 8"); assert.equal(f.estimated_value_low, 900); assert.equal(f.ai_analysis.pcRung, "grade8");
  const none = slabCardFields(normalizeSlab(dragonite)!, { ungraded: 239.18 }, {}, "x") as Record<string, any>;
  assert.equal(none.estimated_value_low, null); // never the raw price for a graded slab
  // An unread grade is still a slab: marked graded, with no value rather than the raw price.
  const unread = slabCardFields(normalizeSlab({ company: "PSA", grade: "" })!, { ungraded: 239.18 }, {}, "x") as Record<string, any>;
  assert.equal(unread.is_graded, true); assert.equal(unread.grade_numeric, null); assert.equal(unread.estimated_value_low, null);
});

test("full analysis prices the slab's grade and still bills like any other card", () => {
  assert.deepEqual(knownGradeOf({ grading_company: "PSA", grade_numeric: 8, grading_cert_number: "1" }), { company: "PSA", numeric: 8, label: undefined, cert_number: "1" });
  assert.equal(knownGradeOf({ grading_company: null, grade_numeric: 8 }), null);
  assert.equal(knownGradeOf({ grading_company: "PSA", grade_numeric: null }), null);
  assert.equal(billingFor({ analysis_depth: "price_only", analysis_status: "complete" }), "charge");
});
