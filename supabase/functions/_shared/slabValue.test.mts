// A slab is valued only at its own company and grade, from the price list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rungForGrade } from "./pcValuation.ts";
import { slabCardFields } from "./priceOnlyCard.ts";
import { certLine, noSalesText, normalizeSlab, slabBadge, slabLabelRead, slabSoldQuery } from "./slabLabel.ts";

const slab = (o: Record<string, unknown>) => normalizeSlab({ company: "PSA", grade: "8", grade_words: "NM-MT", cert_number: "12345678", label_name: "DRAGONITE EX", ...o })!;

test("each company and grade points at its own price, halves included", () => {
  assert.equal(rungForGrade("PSA", 7), "grade7"); assert.equal(rungForGrade("CGC", "7.5"), "grade7");
  assert.equal(rungForGrade("PSA", 8), "grade8"); assert.equal(rungForGrade("BGS", 8.5), "grade8");
  assert.equal(rungForGrade("SGC", 9), "grade9"); assert.equal(rungForGrade("BGS", 9.5), "grade9_5");
  assert.equal(rungForGrade("PSA", 10), "psa10"); assert.equal(rungForGrade("BGS", 10), "bgs10");
  assert.equal(rungForGrade("CGC", 10), "cgc10"); assert.equal(rungForGrade("SGC", 10), "sgc10");
  assert.equal(rungForGrade("CGC", 10, "Pristine"), "cgc10_pristine"); assert.equal(rungForGrade("BGS", 10, "Black Label"), "bgs10_black");
  assert.equal(rungForGrade("TAG", 10), "tag10"); assert.equal(rungForGrade("ACE", 10), "ace10");
  for (let g = 1; g <= 6; g++) assert.equal(rungForGrade("PSA", g), `grade${g}`);
  // No price field exists for these: no rung, so no price.
  assert.equal(rungForGrade("PSA", 6.5), null); assert.equal(rungForGrade("other", 10), null);
});

test("a saved slab is marked graded and valued only at its own grade", () => {
  const ladder = { ungraded: 387, grade8: 1650, grade9: 3459, psa10: 21607 };
  const f = slabCardFields(slab({ psa: { checked: true } }), ladder, {}, "now");
  assert.equal(f.is_graded, true); assert.equal(f.grading_company, "PSA"); assert.equal(f.grade, "8");
  assert.equal(f.cert_number, "12345678"); assert.equal(f.cert_verified, true);
  assert.equal(f.estimated_value_low, 1650); assert.equal(f.estimated_value_high, 1650);
  // PSA 5 has no price in this list: no value, never the raw or a neighbouring grade's price.
  const none = slabCardFields(slab({ grade: "5" }), ladder, {}, "now");
  assert.equal(none.is_graded, true); assert.equal(none.estimated_value_low, null); assert.equal(none.cert_verified, false);
  const black = slabCardFields(slab({ company: "BGS", grade: "10", special: "Black Label" }), { bgs10: 100 }, {}, "now");
  assert.equal(black.grade_special, "Black Label"); assert.equal(black.estimated_value_low, null);
  // A slab whose grade could not be read is still a slab and still gets no raw price.
  const unread = slabCardFields(slab({ grade: "" }), ladder, {}, "now");
  assert.equal(unread.is_graded, true); assert.equal(unread.grade, null); assert.equal(unread.estimated_value_low, null);
});

test("slab wording on the card sheet", () => {
  assert.equal(slabBadge(slab({})), "PSA 8 · NM-MT");
  assert.equal(slabBadge(slab({ company: "BGS", grade: "10", grade_words: "", special: "Black Label" })), "BGS 10 · Black Label");
  assert.equal(certLine(slab({})), "Cert #12345678");
  assert.equal(certLine(slab({ psa: { checked: true } })), "Cert #12345678 · Verified by PSA");
  assert.equal(certLine(slab({ cert_number: "" })), "");
  assert.equal(noSalesText(slab({})), "No recent sales for PSA 8");
  assert.equal(slabSoldQuery("Dragonite EX", "90", slab({})), "Dragonite EX 90 PSA 8");
  assert.equal(slabLabelRead(slab({})), true); assert.equal(slabLabelRead(slab({ label_name: "" })), false);
});
