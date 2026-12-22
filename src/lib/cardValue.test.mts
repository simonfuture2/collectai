import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveCardValue } from "./cardValue.ts";

test("only is_graded makes a card a graded slab", () => {
  // The raw Corphish: a condition ("Near Mint") is not a grade.
  const raw = resolveCardValue({ is_graded: false, condition_grade: "Near Mint", estimated_value_low: 0.1, estimated_value_high: 0.12 });
  assert.equal(raw.isSlab, false); assert.equal(raw.gradeLabel, null);
  const slab = resolveCardValue({ is_graded: true, grading_company: "PSA", grade_numeric: 8, estimated_value_low: 1650, estimated_value_high: 1650 });
  assert.equal(slab.isSlab, true); assert.equal(slab.gradeLabel, "PSA 8"); assert.equal(slab.value, 1650);
  assert.equal(resolveCardValue({ is_graded: false, grading_company: "PSA", grade_numeric: 8 }).isSlab, false);
});
