import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyScan, rejectionText, scanSchema, SCAN_PROMPT, REJECTION_TEXT } from "../_shared/scanRejection.ts";

const ok = { blurry: false, glare_on_text: false, card_cut_off: false, too_dark: false };
const card = { name: " Charizard ", number: "4/102", set: "Base Set", year: "1999", language: "english", variant: "holo", game: "pokemon", slab: null };

test("a readable card front or slab front goes on to the lookup", () => {
  const v = classifyScan({ image_type: "card_front", quality: ok, readable: true, card });
  assert.equal(v.rejected, false); assert.equal(v.card?.name, "Charizard"); assert.equal(v.card?.slab, null);
  const s = classifyScan({ image_type: "slab_front", quality: ok, readable: true, card: { ...card, slab: { company: "PSA", grade: "10", label: "" } } });
  assert.equal(s.rejected, false); assert.equal(s.card?.slab.company, "PSA");
});

test("backs, non-cards and several cards are rejected even when a card was named", () => {
  for (const t of ["card_back", "not_a_card", "multiple_cards"] as const) {
    const v = classifyScan({ image_type: t, quality: ok, readable: true, card });
    assert.equal(v.rejected, true); assert.equal(v.reason, t); assert.equal(v.card, null);
  }
});

test("an unreadable front names its quality problem, in a fixed order", () => {
  const r = (q: Partial<typeof ok>) => classifyScan({ image_type: "card_front", quality: { ...ok, ...q }, readable: false, card: null }).reason;
  assert.equal(r({ blurry: true }), "blurry");
  assert.equal(r({ glare_on_text: true }), "glare_on_text");
  assert.equal(r({ card_cut_off: true }), "card_cut_off");
  assert.equal(r({ too_dark: true }), "too_dark");
  assert.equal(r({ blurry: true, glare_on_text: true, card_cut_off: true, too_dark: true }), "card_cut_off");
  assert.equal(r({ blurry: true, too_dark: true }), "too_dark");
  assert.equal(r({ blurry: true, glare_on_text: true }), "blurry");
  assert.equal(r({}), "unreadable");
});

test("quality flags alone do not reject a readable front", () => {
  assert.equal(classifyScan({ image_type: "card_front", quality: { ...ok, blurry: true }, readable: true, card }).rejected, false);
});

test("a front with neither name nor number, or a wrong-shaped reply, is never looked up", () => {
  assert.equal(classifyScan({ image_type: "card_front", quality: ok, readable: true, card: { ...card, name: "", number: "" } }).reason, "unreadable");
  assert.equal(classifyScan({ image_type: "card_front", quality: ok, readable: true, card: null }).rejected, true);
  assert.equal(classifyScan({ best: card }).rejected, true);
  assert.equal(classifyScan(null).rejected, true);
});

test("each reason shows the agreed sentence", () => {
  assert.equal(rejectionText("card_back"), "That's the back. Flip it over and try again.");
  assert.equal(rejectionText("not_a_card"), "I can't see a card. Put the card inside the box.");
  assert.equal(rejectionText("multiple_cards"), "One card at a time, please.");
  assert.equal(rejectionText("blurry"), "Too blurry. Hold still and try again.");
  assert.equal(rejectionText("glare_on_text"), "Too shiny. Tilt the card away from the light.");
  assert.equal(rejectionText("card_cut_off"), "Move back so the whole card fits in the box.");
  assert.equal(rejectionText("too_dark"), "Too dark. Turn on the flash or find more light.");
  assert.equal(rejectionText("something_else"), REJECTION_TEXT.unreadable);
});

test("the request never asks for alternates and both routes get the same fields", () => {
  assert.ok(!/"alternates"/.test(SCAN_PROMPT));
  assert.ok(SCAN_PROMPT.includes("Only fill 'card' with text you can actually read on this image. Never name a card from a card back, a hand, a table or a blank surface. If neither the name nor collector number is readable, set readable to false. If either one is readable, keep the readable fields and use \"\" for the other; partial reads are allowed."));
  const a = scanSchema("google") as any, b = scanSchema("json_schema") as any;
  assert.deepEqual(Object.keys(a.properties), Object.keys(b.properties));
  assert.deepEqual(Object.keys(a.properties.card.properties), Object.keys(b.properties.card.properties));
  assert.equal(a.properties.alternates, undefined);
});

test("partial printed fields can reach matching without guesses", () => {
  const base = { image_type: "card_front", quality: ok, readable: true };
  assert.equal(classifyScan({ ...base, card: { name: "Charizard", collector_number: "", game: "pokemon" } }).rejected, false);
  assert.equal(classifyScan({ ...base, card: { name: "", collector_number: "4", game: "pokemon" } }).rejected, false);
  assert.equal(classifyScan({ ...base, card: { name: "", collector_number: "" } }).rejected, true);
  assert.deepEqual(Object.keys((scanSchema("google") as any).properties.card.properties), ["game", "name", "collector_number", "set_total", "set_code", "set", "variant", "language", "slab"]);
});

test("the same read says where the card is and which way up it goes", async () => {
  const { readCrop, validBox, EDGES_TEXT } = await import("../_shared/scanRejection.ts");
  assert.match(SCAN_PROMPT, /box_2d/); assert.match(SCAN_PROMPT, /rotation_needed/);
  for (const d of ["google", "json_schema"] as const) {
    const s = scanSchema(d) as { required: string[] };
    assert.ok(s.required.includes("box_2d") && s.required.includes("rotation_needed"));
  }
  assert.deepEqual(readCrop({ box_2d: [120, 80, 900, 700], rotation_needed: "180" }), { box: [120, 80, 900, 700], rotation: 180 });
  assert.deepEqual(readCrop({ box_2d: [], rotation_needed: "45" }), { box: null, rotation: 0 });
  assert.equal(validBox([0, 0, 1000, 1001]), null);
  assert.equal(EDGES_TEXT, "I couldn't find the card's edges. Try a plain, darker background.");
  assert.equal(rejectionText("no_edges"), EDGES_TEXT);

  const front = { image_type: "card_front", quality: ok, readable: true, card };
  // The app found the corners itself: no box needed.
  assert.equal(classifyScan({ ...front, box_2d: [], rotation_needed: "0" }, { cropped: true }).rejected, false);
  // The app could not, and the read has no usable box: retake, nothing is looked up.
  const none = classifyScan({ ...front, box_2d: [], rotation_needed: "0" }, { cropped: false });
  assert.equal(none.rejected, true); assert.equal(none.reason, "no_edges"); assert.equal(none.card, null);
  // The app could not, but the read has a box: carry on with it.
  const boxed = classifyScan({ ...front, box_2d: [100, 100, 900, 700], rotation_needed: "90" }, { cropped: false });
  assert.equal(boxed.rejected, false); assert.deepEqual(boxed.box, [100, 100, 900, 700]); assert.equal(boxed.rotation, 90);
  // Other reasons still come first.
  assert.equal(classifyScan({ image_type: "card_back", quality: ok, readable: false, card: null, box_2d: [] }, { cropped: false }).reason, "card_back");
});
