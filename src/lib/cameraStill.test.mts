import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMERA_CONSTRAINTS, focusConstraint, sameShape, usePhoto } from "./cameraStill.ts";

test("both scan screens ask for the rear camera at 1920x1080 or higher", () => {
  const v = CAMERA_CONSTRAINTS.video as MediaTrackConstraints;
  assert.equal(v.facingMode, "environment");
  assert.ok((v.width as { ideal: number }).ideal >= 1920);
  assert.ok((v.height as { ideal: number }).ideal >= 1080);
});
test("continuous focus is requested only when the camera offers it", () => {
  assert.deepEqual(focusConstraint({ focusMode: ["manual", "continuous"] }), { advanced: [{ focusMode: "continuous" }] });
  assert.equal(focusConstraint({ focusMode: ["manual"] }), null);
  assert.equal(focusConstraint({}), null);
  assert.equal(focusConstraint(undefined), null);
});
test("a camera photo is never smaller than the live picture, and matches its shape when cropping", () => {
  assert.equal(usePhoto({ w: 4032, h: 2268 }, { w: 1920, h: 1080 }, true), true);
  assert.equal(usePhoto({ w: 4032, h: 3024 }, { w: 1920, h: 1080 }, true), false);
  assert.equal(usePhoto({ w: 4032, h: 3024 }, { w: 1920, h: 1080 }, false), true);
  assert.equal(usePhoto({ w: 640, h: 360 }, { w: 1920, h: 1080 }, false), false);
  assert.equal(sameShape(0, 0, 1920, 1080), false);
});
