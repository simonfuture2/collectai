import { test } from "node:test";
import assert from "node:assert/strict";
import { splitFile, headerProblem, countRows, fileProblem, importProblem, startDecision } from "./rules.ts";

test("slices end on line breaks and lose no product", () => {
  const lines = Array.from({ length: 500 }, (_, i) => `${i + 1},Set,Card #${i + 1},$1.00`);
  const text = "\uFEFFid,console-name,product-name,loose-price\r\n" + lines.join("\n") + "\n";
  const { header, chunks } = splitFile(text, 1000);
  assert.equal(header, "id,console-name,product-name,loose-price");
  assert.ok(chunks.length > 5);
  assert.deepEqual(chunks.join("\n").split("\n").filter(Boolean), lines);
  assert.equal(countRows(chunks), 500);
});

test("a file without a trailing line break keeps its last product", () => {
  const { chunks } = splitFile("id,product-name,loose-price\n1,A,$1.00\n2,B,$2.00", 5);
  assert.equal(countRows(chunks), 2);
});

test("an error page is not accepted as a price file", () => {
  assert.match(headerProblem("<html><body>Too many requests")!, /missing columns/);
  assert.equal(headerProblem("id,console-name,product-name,loose-price,condition-22-price"), null);
});

test("a short or empty file changes nothing", () => {
  assert.match(fileProblem(0, 99000)!, /empty/);
  assert.match(fileProblem(50000, 99000)!, /expected about 99000/);
  assert.equal(fileProblem(99385, 99525), null);
  assert.equal(fileProblem(100, 0), null);
});

test("a run fails when lines go missing or too many are unreadable", () => {
  assert.equal(importProblem({ fileRows: 1000, savedRows: 995, skippedRows: 5, expectedRows: 1000 }), null);
  assert.match(importProblem({ fileRows: 1000, savedRows: 980, skippedRows: 20, expectedRows: 1000 })!, /could not be read/);
  assert.match(importProblem({ fileRows: 900, savedRows: 900, skippedRows: 0, expectedRows: 1000 })!, /900 of 1000/);
});

test("one good import per day; the later run retries only a failure", () => {
  const now = new Date("2026-12-22T06:37:00Z");
  assert.equal(startDecision([{ status: "ok", started_at: "2026-12-22T04:37:00Z" }], now), "done_today");
  assert.equal(startDecision([{ status: "failed", started_at: "2026-12-22T04:37:00Z" }], now), "run");
  assert.equal(startDecision([{ status: "ok", started_at: "2026-12-21T04:37:00Z" }], now), "run");
  assert.equal(startDecision([{ status: "running", started_at: "2026-12-22T06:30:00Z" }], now, true), "in_progress");
  assert.equal(startDecision([{ status: "running", started_at: "2026-12-22T04:37:00Z" }], now), "run");
  assert.equal(startDecision([{ status: "ok", started_at: "2026-12-22T04:37:00Z" }], now, true), "run");
});
