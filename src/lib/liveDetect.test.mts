import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIVE, GAMES, GUIDE, PILL, FALLBACK_HINT, cardOutputSize, categoryFor, coverageOk, emaQuad, errorPill, guideBox, nextLanguage,
  orderCorners, padQuad, quadMotion, shapeKind, trackPhase, loopPaused, boxToQuad, finalTurn, paddedLayout, type Quad,
} from "./liveDetect.ts";

test("card shape accepted in portrait and landscape within ±15%, other shapes rejected", () => {
  assert.equal(shapeKind(63, 88), "card");
  assert.equal(shapeKind(88, 63), "card");
  assert.equal(shapeKind(100, 100), null);
  assert.equal(shapeKind(58.5, 100), "slab");
});

test("coverage must be between 12% and 90% of the frame", () => {
  assert.equal(coverageOk(0.11), false);
  assert.equal(coverageOk(0.12), true);
  assert.equal(coverageOk(0.9), true);
  assert.equal(coverageOk(0.91), false);
});

test("corners are ordered tl, tr, br, bl whatever order they arrive in", () => {
  const q = orderCorners([{ x: 10, y: 90 }, { x: 90, y: 10 }, { x: 10, y: 10 }, { x: 90, y: 90 }]);
  assert.deepEqual(q, [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }]);
});

test("smoothing moves part of the way and motion measures average corner shift", () => {
  const a: Quad = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  const b = a.map(p => ({ x: p.x + 10, y: p.y })) as Quad;
  const s = emaQuad(a, b, 0.5);
  assert.equal(s[0].x, 5);
  assert.equal(quadMotion(a, b), 10);
});

test("game picker maps to existing price-check categories; Auto/Sports/Other send none", () => {
  assert.equal(categoryFor("pokemon"), "pokemon-cards");
  assert.equal(categoryFor("dragonball"), "dragon-ball-cards");
  assert.equal(categoryFor("auto"), undefined);
  assert.equal(categoryFor("sports"), undefined);
  assert.equal(GAMES[0].label, "Any game");
});

test("language button cycles Any → English → Japanese → Korean → Chinese → Any", () => {
  assert.equal(nextLanguage("any"), "english");
  assert.equal(nextLanguage("korean"), "chinese");
  assert.equal(nextLanguage("chinese"), "any");
});

test("errors read in plain words, including the hourly limit", () => {
  assert.deepEqual(errorPill(429), { text: "You've hit 100 scans this hour – try again later", hardPause: true });
  assert.equal(errorPill(422).text, "Couldn't read that card – try less glare");
  assert.equal(errorPill(503).text, "Busy – trying again");
});

test("error pause is 2 seconds and result shows for 1.2 seconds", () => {
  assert.equal(LIVE.ERROR_PAUSE_MS, 2000);
  assert.equal(LIVE.RESULT_MS, 1200);
});

test("loop pauses only while capturing/checking or before the camera is ready", () => {
  for (const p of ["capturing", "checking", "idle"] as const) assert.equal(loopPaused(p), true);
  for (const p of ["searching", "tracking", "steady", "result", "error"] as const) assert.equal(loopPaused(p), false);
});

test("detection chooses hints only and fallback always asks for a shutter tap", () => {
  assert.equal(trackPhase(false, 0), "searching");
  assert.equal(trackPhase(true, 0.1), "tracking");
  assert.equal(trackPhase(true, 0.4), "steady");
  assert.equal(PILL.searching, "Put the card inside the box");
  assert.equal(PILL.closer, "Move closer");
  assert.equal(PILL.steady, "Hold still");
  assert.equal(FALLBACK_HINT, "Line the card up in the box, then tap the button.");
});

const rect = (x: number, y: number, w: number, h: number): Quad => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

test("the crop keeps 3% of the card's size around it on every side", () => {
  assert.equal(LIVE.CROP_PAD, 0.03);
  const p = padQuad(rect(100, 100, 630, 880), LIVE.CROP_PAD, 4000, 3000);
  assert.deepEqual(p.map(c => [Math.round(c.x), Math.round(c.y)]), [[81, 74], [749, 74], [749, 1006], [81, 1006]]);
});

test("a found card is flattened to 63:88 and a slab to the slab shape, with the 3% margin outside the card", () => {
  // A slightly off-shape quad still comes out as an exact card.
  const card = paddedLayout(rect(0, 0, 640, 870), "card", 0.03);
  assert.deepEqual([card.cw, card.ch], [623, 870]);
  assert.ok(Math.abs(card.cw / card.ch - 63 / 88) < 0.002);
  assert.deepEqual([card.x, card.y, card.w, card.h], [18, 26, 659, 922]);
  const slab = paddedLayout(rect(0, 0, 600, 1000), "slab", 0.03);
  assert.deepEqual([slab.cw, slab.ch], [585, 1000]);
  // A card lying sideways in the photo keeps its long side along the photo until it is turned.
  const side = paddedLayout(rect(0, 0, 880, 630), "card", 0.03);
  assert.deepEqual([side.cw, side.ch], [880, 630]);
  // Never larger than 2000 px, margin included.
  const big = paddedLayout(rect(0, 0, 2520, 3520), "card", 0.03);
  assert.ok(big.h <= 2000 && big.h >= 1995);
});

test("the photo read's box [ymin, xmin, ymax, xmax] on a 0-1000 scale becomes a crop in the photo", () => {
  assert.deepEqual(boxToQuad([100, 200, 900, 800], 3000, 4000), rect(600, 400, 1800, 3200));
  assert.deepEqual(boxToQuad(["100", "200", "900", "800"], 1000, 1000), rect(200, 100, 600, 800));
  for (const bad of [null, [], [0, 0, 1000], [100, 200, 90, 800], [100, 200, 900, 1200], [-5, 0, 500, 500], [0, 0, 20, 900], ["a", 0, 500, 500]]) {
    assert.equal(boxToQuad(bad, 3000, 4000), null);
  }
});

test("the saved photo has its long side vertical and its text the right way up", () => {
  assert.equal(finalTurn(630, 880, 0), 0);      // already upright
  assert.equal(finalTurn(630, 880, 180), 180);  // upside down
  assert.equal(finalTurn(880, 630, 90), 90);    // phone held sideways
  assert.equal(finalTurn(880, 630, 270), 270);
  assert.equal(finalTurn(880, 630, 0), 90);     // no turn known: the long side still goes vertical
  assert.equal(finalTurn(630, 880, 90), 180);   // a card printed sideways stays long-side-up
  assert.equal(finalTurn(630, 880, 45), 0);     // anything but 0/90/180/270 is ignored
});

test("padding never leaves the photo", () => {
  const p = padQuad(rect(0, 10, 630, 880), 0.03, 640, 895);
  assert.deepEqual(p.map(c => [Math.round(c.x), Math.round(c.y)]), [[0, 0], [640, 0], [640, 895], [0, 895]]);
});

test("the sent card keeps its real size and is only shrunk past 2000 px", () => {
  assert.deepEqual(cardOutputSize(rect(0, 0, 900, 1257)), { w: 900, h: 1257 });
  assert.deepEqual(cardOutputSize(rect(0, 0, 2148, 3000)), { w: 1432, h: 2000 });
  assert.deepEqual(cardOutputSize(rect(0, 0, 1257, 900)), { w: 1257, h: 900 });
});

test("guide box is a 63:88 card, 60% tall in portrait and 70% in landscape", () => {
  for (const [cw, ch, share] of [[820, 1180, 0.6], [1180, 820, 0.7], [844, 390, 0.7]] as const) {
    const g = guideBox(cw, ch);
    assert.ok(Math.abs(g.h - ch * share) < 0.5, `${cw}x${ch}`);
    assert.ok(Math.abs(g.w / g.h - 63 / 88) < 1e-9);
    assert.ok(Math.abs(g.x + g.w / 2 - cw / 2) < 1e-9);
  }
});

test("guide box stays clear of the side controls and leaves room for the hint under it", () => {
  for (const [cw, ch] of [[1180, 820], [844, 390], [667, 375], [568, 320], [1366, 1024]] as const) {
    const g = guideBox(cw, ch);
    assert.ok(g.x >= GUIDE.LANDSCAPE_LEFT, `left rail ${cw}x${ch}`);
    assert.ok(g.x + g.w <= cw - GUIDE.LANDSCAPE_RIGHT, `right rail ${cw}x${ch}`);
    assert.ok(g.y >= 8 && g.y + g.h + GUIDE.HINT_ROOM <= ch + 0.5, `hint room ${cw}x${ch}`);
  }
  for (const [cw, ch] of [[390, 844], [820, 1180], [320, 568]] as const) {
    const g = guideBox(cw, ch);
    assert.ok(g.x >= GUIDE.PORTRAIT_SIDE - 0.5 && g.x + g.w <= cw - GUIDE.PORTRAIT_SIDE + 0.5, `${cw}x${ch}`);
  }
});

test("on a small phone the guide box shrinks instead of running under the bottom controls", () => {
  const g = guideBox(375, 667, 380);
  assert.ok(g.y >= GUIDE.PORTRAIT_TOP && g.y + g.h <= 372, JSON.stringify(g));
  assert.ok(Math.abs(g.w / g.h - 63 / 88) < 1e-9);
  // An iPad has the room, so it keeps the full 60%.
  const pad = guideBox(820, 1180, 890);
  assert.ok(Math.abs(pad.h - 708) < 0.5);
  assert.equal(pad.y + pad.h, 882); // right above the hint line
});
