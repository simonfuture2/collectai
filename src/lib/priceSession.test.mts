import { test } from "node:test";
import assert from "node:assert/strict";
import { addToSession, clearSession, patchSession, readSession, removeFromSession, sessionTotal, sessionTray, updateSessionPick, type SessionCheck } from "./priceSession.ts";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const item = (i: number, price: number | null): SessionCheck => ({ priceCheckId: String(i), imagePath: "u/p.jpg", name: `C${i}`, price, at: i });

test("tray is sorted by value high to low, unmatched last", () => {
  assert.deepEqual(sessionTray([item(1, 5), item(2, null), item(3, 50)]).map(i => i.priceCheckId), ["3", "1", "2"]);
});

test("tray keeps only the last five checks", () => {
  const list = Array.from({ length: 25 }, (_, i) => item(i, 1000 - i));
  const tray = sessionTray(list);
  assert.equal(tray.length, 5);
  assert.ok(!tray.some(i => Number(i.priceCheckId) < 20));
});

test("adding the same check replaces it, and a new pick updates its price", () => {
  const s = mem();
  addToSession(item(1, 5), s); addToSession(item(1, 6), s);
  assert.equal(readSession(s).length, 1);
  updateSessionPick("1", "New", 99, s);
  assert.equal(readSession(s)[0].price, 99);
});

test("removing a check drops only that card, and clear empties the stack", () => {
  const s = mem();
  addToSession(item(1, 5), s); addToSession(item(2, 7), s);
  removeFromSession("1", s);
  assert.deepEqual(readSession(s).map(i => i.priceCheckId), ["2"]);
  clearSession(s);
  assert.equal(readSession(s).length, 0);
});

test("total value sums raw prices and ignores unmatched cards", () => {
  assert.equal(sessionTotal([item(1, 5), item(2, null), item(3, 12.5)]), 17.5);
});

test("optional fields survive a refresh and can be patched", () => {
  const s = mem();
  addToSession({ ...item(1, 5), number: "4", set: "Base", parallel: "Holo", language: "japanese", candidateCount: 3 }, s);
  patchSession("1", { savedCardId: "card-1" }, s);
  const [r] = readSession(s);
  assert.equal(r.parallel, "Holo"); assert.equal(r.candidateCount, 3); assert.equal(r.savedCardId, "card-1");
});

test("the complete chosen option, finish and printed details survive restoration", () => {
  const s = mem();
  const candidates = [
    { productId: 10, name: "Charizard [Reverse Holo] #4", set: "Base", number: "4", ladder: { ungraded: 12.5, psa10: 100 }, url: "https://www.pricecharting.com/game/10" },
    { productId: 11, name: "Charizard [Holo] #4", set: "Base", number: "4", ladder: { ungraded: 20 }, url: "https://www.pricecharting.com/game/11" },
  ];
  addToSession({ ...item(1, 12.5), candidates, selectedId: 10, productId: 10, parallel: "Reverse Holo", matchLevel: "PARTIAL", needsConfirmation: false,
    printed: { name: "Charizard", collector_number: "4", set_total: "102", variant: "Reverse Holo" }, backPath: "u/back.jpg" }, s);
  const [r] = readSession(s);
  assert.equal(r.selectedId, 10);
  assert.equal(r.candidates?.[0].name, "Charizard [Reverse Holo] #4");
  assert.equal(r.candidates?.[0].ladder.psa10, 100);
  assert.equal(r.printed?.set_total, "102");
  assert.equal(r.backPath, "u/back.jpg");
  assert.equal(r.needsConfirmation, false);
});
