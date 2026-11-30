import { test } from "node:test";
import assert from "node:assert/strict";
import { movers, isSingleCard, weekStart, enoughData, postSlug } from "./blogRules.ts";

const pt = (id: number, cents: number) => ({ id, name: `Card ${id}`, set: "S", cents });

test("movers need a 10% change and a $10 price", () => {
  const { risers, fallers } = movers([pt(1, 10000), pt(2, 10000), pt(3, 500), pt(4, 10000)], [pt(1, 12000), pt(2, 10500), pt(3, 900), pt(4, 8000)]);
  assert.deepEqual(risers.map((m) => [m.id, m.pct]), [[1, 20]]);
  assert.deepEqual(fallers.map((m) => [m.id, m.pct]), [[4, -20]]);
});
test("cards missing from last week are not movers", () => {
  assert.equal(movers([], [pt(1, 50000)]).risers.length, 0);
});
test("sealed products are not chase cards", () => {
  assert.equal(isSingleCard("Booster Box"), false);
  assert.equal(isSingleCard("Elite Trainer Box"), false);
  assert.equal(isSingleCard("Charizard ex #199"), true);
});
test("week starts on Monday and slug is one per game per week", () => {
  assert.equal(weekStart(new Date("2026-11-30T13:00:00Z")), "2026-11-30");
  assert.equal(weekStart(new Date("2026-12-06T23:00:00Z")), "2026-11-30");
  assert.equal(postSlug("pokemon", "2026-11-30"), "pokemon-market-week-of-2026-11-30");
});
test("no post without at least 5 chase cards", () => {
  assert.equal(enoughData([pt(1, 1), pt(2, 1), pt(3, 1), pt(4, 1)]), false);
  assert.equal(enoughData([pt(1, 1), pt(2, 1), pt(3, 1), pt(4, 1), pt(5, 1)]), true);
});
