import { test } from "node:test";
import assert from "node:assert/strict";
import { originalPath } from "./cardCrop.ts";

test("the untouched file has the matching original name", () => {
  assert.equal(originalPath("u/collect-d/front.jpg"), "u/collect-d/front_original.jpg");
  assert.equal(originalPath("u/collect-d/back.jpg"), "u/collect-d/back_original.jpg");
  assert.equal(originalPath("u/live-123.jpg"), "u/live-123_original.jpg");
});
