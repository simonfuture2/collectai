import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyPair, COLLECT_FRONT_PROMPT, COLLECT_BACK_PROMPT, expectedChoice, readyToAdd, collectSchema, CASE_WARNING, SLEEVE_WARNING } from "./collectVerify.ts";

const q = { blurry: false, glare_on_text: false, card_cut_off: false, too_dark: false };
const front = { image_type: "card_front", quality: q, readable: true, corners_visible: true, heavy_glare: false, holder: "none", standard_card_shape: true, back_game: "",
  card: { game: "pokemon", name: "Minun", collector_number: "61", set_total: "107", set_code: "", set: "", variant: "reverse holo", language: "english", slab: null } };
const back = { image_type: "card_back", quality: q, readable: false, card: null, corners_visible: true, heavy_glare: false, holder: "none", standard_card_shape: true, back_game: "pokemon" };

test("a good pair passes with the card read from the front", () => {
  const v = verifyPair(front, back);
  assert.equal(v.ok, true); assert.equal(v.retake, null); assert.equal(v.card?.name, "Minun"); assert.deepEqual(v.warnings, []);
});
test("a blurry back names the back and keeps the front", () => {
  const v = verifyPair(front, { ...back, quality: { ...q, blurry: true } });
  assert.equal(v.retake, "back"); assert.equal(v.message, "The back photo is blurry. Let's take it again.");
});
test("front problems are reported before back problems", () => {
  const v = verifyPair({ ...front, quality: { ...q, too_dark: true } }, { ...back, quality: { ...q, blurry: true } });
  assert.equal(v.retake, "front"); assert.equal(v.message, "The front photo is too dark. Let's take it again.");
});
test("missing corners, glare and wrong sides are rejected", () => {
  assert.equal(verifyPair({ ...front, corners_visible: false }, back).message, "The front photo cuts off part of the card. Let's take it again.");
  assert.equal(verifyPair(front, { ...back, heavy_glare: true }).message, "The back photo has too much glare. Let's take it again.");
  assert.equal(verifyPair(back, back).retake, "front");
  assert.equal(verifyPair(front, front).message, "The back photo shows the front of the card. Let's take it again.");
  assert.equal(verifyPair(front, { ...back, image_type: "not_a_card" }).retake, "back");
});
test("the back must belong to the same game and shape", () => {
  assert.equal(verifyPair(front, { ...back, back_game: "magic" }).message, "The back photo is from a different card game than the front. Let's take it again.");
  assert.equal(verifyPair(front, { ...back, back_game: "" }).ok, true);
  assert.equal(verifyPair(front, { ...back, standard_card_shape: false }).retake, "back");
});
test("a sleeve warns, a case warns, neither blocks", () => {
  assert.deepEqual(verifyPair({ ...front, holder: "sleeve" }, back).warnings, [SLEEVE_WARNING]);
  const v = verifyPair(front, { ...back, holder: "toploader" });
  assert.equal(v.ok, true); assert.deepEqual(v.warnings, [CASE_WARNING]);
  assert.equal(CASE_WARNING, "Take it out of the case for a better grade estimate.");
});
test("a card handed over from Price Check must match the photo", () => {
  const options = [{ productId: 5, name: "Minun [Reverse Holo] #61", set: "Pokemon", number: "61", finish: "Reverse Holo", ladder: {} }];
  assert.equal(expectedChoice(options, 5), "match");
  assert.equal(expectedChoice(options, 9), "mismatch");
  assert.equal(expectedChoice(options, null), "none");
});
test("only a passed, confirmed, priced card can be added", () => {
  const options = [{ productId: 5, name: "x", set: null, number: null, finish: "Normal", ladder: {} }];
  const base = { ok: true, needsConfirmation: false, mismatch: false, options };
  assert.equal(readyToAdd(base, 5), true);
  assert.equal(readyToAdd({ ...base, needsConfirmation: true }, 5), false);
  assert.equal(readyToAdd({ ...base, ok: false }, 5), false);
  assert.equal(readyToAdd({ ...base, mismatch: true }, 5), false);
  assert.equal(readyToAdd(base, 6), false);
  assert.equal(readyToAdd(base, null), false);
});
test("both schema dialects require the same fields", () => {
  assert.deepEqual(collectSchema("google").required, collectSchema("json_schema").required);
});

test("both collection sides ask for crop and upright direction in the same photo gate read", () => {
  for (const p of [COLLECT_FRONT_PROMPT, COLLECT_BACK_PROMPT]) {
    assert.match(p, /box_2d/); assert.match(p, /rotation_needed/); assert.match(p, /grading label is at the top/);
  }
  for (const d of ["google", "json_schema"] as const) {
    const s = collectSchema(d) as { required: string[] };
    assert.ok(s.required.includes("box_2d") && s.required.includes("rotation_needed"));
  }
});
