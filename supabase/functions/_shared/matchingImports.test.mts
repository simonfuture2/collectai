// Guards the single matching path: both scan functions use the shared printed-text lookup,
// and the old name-word ranking never comes back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const SCAN_FUNCTIONS = ["../price-check/index.ts", "../verify-collect-photos/index.ts"];
const OLD_RANKING = ["groupParallels", "languageBoost", "parallelLabel", "baseKey(", "rank("];

test("price-check and verify-collect-photos import the same shared matching modules", () => {
  for (const f of SCAN_FUNCTIONS) {
    const src = read(f);
    assert.match(src, /import \{[^}]*\blookupScannedCard\b[^}]*\} from "\.\.\/_shared\/cardLookup\.ts"/, f);
    assert.match(src, /from "\.\.\/_shared\/cardMatching\.ts"/, f);
  }
});

test("the slab-aware lookup only ever matches through the shared printed-text lookup", () => {
  const src = read("./cardLookup.ts");
  const body = src.slice(src.indexOf("export async function lookupScannedCard"));
  assert.match(body, /if \(!slab\) return \{ \.\.\.\(await lookupPrintedCard\(card, admin, mark\)\), reading: card \};/); // raw cards: unchanged
  assert.equal(/searchCatalogCandidates|searchProducts|fetchProductById/.test(body), false);
});

test("nothing in the scan path uses the old name-word ranking", () => {
  for (const f of [...SCAN_FUNCTIONS, "./cardLookup.ts", "./cardMatching.ts", "../price-check/ranking.ts"]) {
    const src = read(f);
    for (const name of OLD_RANKING) assert.equal(src.includes(name), false, `${f} still mentions ${name}`);
  }
});

test("the stored-list search only accepts a printed reading", () => {
  const src = read("./pricecharting.ts");
  const body = src.slice(src.indexOf("export async function searchCatalogCandidates"), src.indexOf("async function searchPrintedCandidates"));
  assert.match(body, /if \(!identification\.strictReading\) return \[\];/);
  assert.equal(/tokensOf|score \+=/.test(body), false);
});
