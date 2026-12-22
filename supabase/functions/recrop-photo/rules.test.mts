import { test } from "node:test";
import assert from "node:assert/strict";
import { isRecropPath, originalOf, uniqueTargets } from "./rules.ts";

const u = "44e2365c-94b2-47cf-9623-3a52f2299f5d", d = "93856409-09c2-4df8-9b95-2b1a4edd4023";

test("only scan-screen photos can be re-cropped, never the untouched copies or other files", () => {
  assert.ok(isRecropPath(`${u}/collect-${d}/front.jpg`));
  assert.ok(isRecropPath(`${u}/collect-${d}/back.jpg`));
  assert.ok(isRecropPath(`${u}/live-1797899154674.jpg`));
  for (const bad of [`${u}/collect-${d}/front_original.jpg`, `${u}/live-1_original.jpg`, `${u}/1700000.png`, `${u}/../x/live-1.jpg`, `live-1.jpg`, null, 5]) {
    assert.equal(isRecropPath(bad), false);
  }
});

test("the untouched copy sits next to the photo", () => {
  assert.equal(originalOf(`${u}/collect-${d}/front.jpg`), `${u}/collect-${d}/front_original.jpg`);
  assert.equal(originalOf(`${u}/live-17.jpg`), `${u}/live-17_original.jpg`);
});

test("a photo shared by a card and a price check is listed once", () => {
  const p = `${u}/live-17.jpg`;
  const list = uniqueTargets([{ path: p, side: "front", label: "Corphish" }, { path: p, side: "front", label: "Price check" }, { path: "x.jpg", side: "front", label: "other" }]);
  assert.deepEqual(list, [{ path: p, side: "front", label: "Corphish" }]);
});
