import { test } from "node:test";
import assert from "node:assert/strict";
import { TUTORIALS, tutorialButtons, shouldAutoShow, scanTipsOn, readHidden, writeHidden, type DeviceStore, type ProfileStore } from "./scanTutorial.ts";

const memory = () => {
  const m = new Map<string, string>();
  const store: DeviceStore = { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } };
  return { m, device: () => store };
};
const broken = (): DeviceStore => { throw new Error("storage blocked"); };
const profileOf = (row: Record<string, boolean> | null, canWrite = true) => {
  const writes: unknown[] = [];
  const p: ProfileStore = { read: async () => row, write: async (_id, patch) => { writes.push(patch); return canWrite; } };
  return { p, writes };
};

test("Price Check tutorial has Simon's four cards", () => {
  assert.deepEqual(TUTORIALS.price.cards.map(c => c.text), [
    "Put one card inside the box. Front side up.",
    "Tap the big round button.",
    "We'll tell you the card and its price. If it's not right, tap the right one below.",
    "You can save up to 5 cards here. Tap the arrow to add them to your collection.",
  ]);
});
test("Add to Collection tutorial has Simon's four cards", () => {
  assert.deepEqual(TUTORIALS.collect.cards.map(c => c.text), [
    "Put your card on a flat table in a bright room.",
    "Take a photo of the front.",
    "Flip it over and take a photo of the back.",
    "We check both photos, add your card, then study it for a grade.",
  ]);
});
test("every card has its own picture", () => {
  for (const t of Object.values(TUTORIALS)) assert.equal(new Set(t.cards.map(c => c.picture)).size, t.cards.length);
});
test("first card has no Back, last card says Let's go!", () => {
  assert.deepEqual(tutorialButtons(0, 4), { back: false, next: "Next" });
  assert.deepEqual(tutorialButtons(2, 4), { back: true, next: "Next" });
  assert.deepEqual(tutorialButtons(3, 4), { back: true, next: "Let's go!" });
});
test("shows automatically until hidden", () => {
  assert.equal(shouldAutoShow(false), true);
  assert.equal(shouldAutoShow(true), false);
});
test("each mode reads its own profile setting", async () => {
  const { p } = profileOf({ tutorial_price_check_hidden: true, tutorial_collect_hidden: false });
  const { device } = memory();
  assert.equal(await readHidden(p, device, "u1", "price"), true);
  assert.equal(await readHidden(p, device, "u1", "collect"), false);
});
test("signed-out users and unreachable profiles fall back to the device", async () => {
  const { device } = memory();
  const { p, writes } = profileOf(null, false);
  assert.equal(await writeHidden(p, device, null, ["collect"], true), "device");
  assert.equal(writes.length, 0);
  assert.equal(await readHidden(p, device, null, "collect"), true);
  assert.equal(await readHidden(p, device, null, "price"), false);
  assert.equal(await writeHidden(p, device, "u1", ["price"], true), "device");
  assert.equal(await readHidden(p, device, "u1", "price"), true);
});
test("blocked device storage never throws", async () => {
  const { p } = profileOf(null, false);
  assert.equal(await readHidden(p, broken, null, "price"), false);
  assert.equal(await writeHidden(p, broken, null, ["price"], true), "device");
});
test("Show scan tips resets both tutorials on the profile", async () => {
  const { m, device } = memory();
  m.set("tutorial_price_check_hidden", "1");
  const { p, writes } = profileOf({}, true);
  assert.equal(await writeHidden(p, device, "u1", ["price", "collect"], false), "profile");
  assert.deepEqual(writes, [{ tutorial_price_check_hidden: false, tutorial_collect_hidden: false }]);
  assert.equal(m.size, 0);
  assert.equal(scanTipsOn({ price: true, collect: true }), false);
  assert.equal(scanTipsOn({ price: true, collect: false }), true);
});
