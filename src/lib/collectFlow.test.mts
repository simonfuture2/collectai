import { test } from "node:test";
import assert from "node:assert/strict";
import { stepLabel, resumeStep, isResumable, nextAfterSave, backStep, fitWithin, draftPhotoPath, toQueue, numberOfTotal, cleanCardName } from "./collectFlow.ts";

test("six numbered steps; checking and result show no number", () => {
  assert.equal(stepLabel("ready"), "Step 1 of 6");
  assert.equal(stepLabel("front"), "Step 2 of 6");
  assert.equal(stepLabel("checkBack"), "Step 6 of 6");
  assert.equal(stepLabel("checking"), null);
  assert.equal(stepLabel("result"), null);
});
test("a returning user continues from what is saved", () => {
  assert.equal(resumeStep(null), "front");
  assert.equal(resumeStep({ front_path: "f" }), "flip");
  assert.equal(resumeStep({ front_path: "f", back_path: "b", status: "in_progress", extracted: {} }), "checking");
  assert.equal(resumeStep({ front_path: "f", back_path: "b", status: "verifying" }), "checking");
  assert.equal(resumeStep({ front_path: "f", back_path: "b", status: "failed", extracted: { ok: false, retake: "back" } }), "back");
  assert.equal(resumeStep({ front_path: "f", back_path: "b", status: "in_progress", extracted: { ok: true } }), "result");
});
test("only unfinished drafts with a saved photo are offered", () => {
  assert.equal(isResumable({ front_path: "f", status: "in_progress" }), true);
  assert.equal(isResumable({ status: "in_progress" }), false);
  assert.equal(isResumable({ front_path: "f", back_path: "b", status: "added" }), false);
});
test("a retaken front keeps the saved back", () => {
  assert.equal(nextAfterSave("front", { front_path: "f" }), "flip");
  assert.equal(nextAfterSave("front", { front_path: "f", back_path: "b" }), "checking");
  assert.equal(nextAfterSave("back", { front_path: "f", back_path: "b" }), "checking");
});
test("back button", () => {
  assert.equal(backStep("ready"), null);
  assert.equal(backStep("checkFront"), "front");
  assert.equal(backStep("back"), "flip");
  assert.equal(backStep("checking"), undefined);
});
test("photos shrink to 2000 px on the long edge and never grow", () => {
  assert.deepEqual(fitWithin(4000, 3000), { width: 2000, height: 1500 });
  assert.deepEqual(fitWithin(3000, 4000), { width: 1500, height: 2000 });
  assert.deepEqual(fitWithin(1200, 900), { width: 1200, height: 900 });
});
test("photo path sits in the draft's own folder", () => {
  assert.equal(draftPhotoPath("u1", "d1", "back"), "u1/collect-d1/back.jpg");
});
test("handover queue keeps id and finish", () => {
  assert.deepEqual(toQueue([{ productId: 7, finish: "Reverse Holo", name: "Minun" }, { productId: null }, "x"]), [{ productId: 7, finish: "Reverse Holo", name: "Minun" }]);
  assert.deepEqual(toQueue(undefined), []);
});
test("display helpers", () => {
  assert.equal(numberOfTotal("61", "107"), "61/107");
  assert.equal(numberOfTotal("61", ""), "61");
  assert.equal(cleanCardName("Minun [Reverse Holo] #61"), "Minun");
});

test("each side keeps an untouched copy next to the saved photo", async () => {
  const { draftPhotoPath, originalPhotoPath } = await import("./collectFlow.ts");
  assert.equal(draftPhotoPath("u1", "d1", "front"), "u1/collect-d1/front.jpg");
  assert.equal(originalPhotoPath("u1", "d1", "front"), "u1/collect-d1/front_original.jpg");
  assert.equal(originalPhotoPath("u1", "d1", "back"), "u1/collect-d1/back_original.jpg");
});

test("a slab gets its own step wording and no grade-estimate promise", async () => {
  const { collectText, addedText } = await import("./collectFlow.ts");
  assert.equal(collectText(true).front, "Take a photo of the FRONT of the slab, label included");
  assert.equal(collectText(true).back, "Now take the BACK of the slab");
  assert.equal(collectText(false).front, "Take a photo of the FRONT.");
  assert.doesNotMatch(addedText(true, { kind: "studying" }), /grade estimate/);
  assert.match(addedText(false, { kind: "studying" }), /grade estimate/);
  assert.match(addedText(true, { kind: "credits" }), /full analysis hasn't started/);
});
