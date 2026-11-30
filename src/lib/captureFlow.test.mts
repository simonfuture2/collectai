import { test } from "node:test";
import assert from "node:assert/strict";
import { captureStep, pairPhotos, swapPair, canAddPairs } from "./captureFlow.ts";

test("capture goes front, then back, then review", () => {
  assert.equal(captureStep(null, null), "front");
  assert.equal(captureStep("f", null), "back");
  assert.equal(captureStep("f", "b"), "review");
});
test("uploaded photos pair in order: front, back, next front", () => {
  assert.deepEqual(pairPhotos(["1", "2", "3", "4", "5"]), [
    { front: "1", back: "2" }, { front: "3", back: "4" }, { front: "5", back: null },
  ]);
});
test("a card missing its back blocks adding", () => {
  assert.equal(canAddPairs(pairPhotos(["1", "2", "3"])), false);
  assert.equal(canAddPairs(pairPhotos(["1", "2"])), true);
  assert.equal(canAddPairs([]), false);
});
test("swap flips front and back of one card only", () => {
  const p = swapPair(pairPhotos(["1", "2", "3", "4"]), 1);
  assert.deepEqual(p, [{ front: "1", back: "2" }, { front: "4", back: "3" }]);
});
