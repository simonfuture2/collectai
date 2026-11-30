import { test } from "node:test";
import assert from "node:assert/strict";
import { verifySale, tcgGame, priceCents, saleSourceId, underDailyCap } from "./saleNewsRules.ts";

const src = "SOLD! A 1999 Pokémon Japanese Base Set Charizard PSA 10 just sold for $2.4 million at Goldin.";

test("publishes only facts found in the source", () => {
  assert.equal(verifySale({ cardName: "Japanese Base Set Charizard", priceText: "$2.4 million", year: "1999", grade: "PSA 10" }, src).ok, true);
  assert.equal(verifySale({ cardName: "Japanese Base Set Charizard", priceText: "$3.1 million" }, src).ok, false);
  assert.equal(verifySale({ cardName: "Pikachu Illustrator", priceText: "$2.4 million" }, src).ok, false);
  assert.equal(verifySale({ cardName: "Japanese Base Set Charizard", priceText: "$2.4 million", grade: "BGS 9.5" }, src).ok, false);
});
test("sports and comics are skipped", () => {
  assert.equal(tcgGame("1952 Topps Mickey Mantle sold for $12.6 million"), null);
  assert.equal(verifySale({ cardName: "Topps Mickey Mantle", priceText: "$12.6 million" }, "1952 Topps Mickey Mantle sold for $12.6 million").ok, false);
  assert.equal(tcgGame("One Piece Luffy manga rare"), "onepiece");
});
test("prices are read as written", () => {
  assert.equal(priceCents("$2.4 million"), 240000000);
  assert.equal(priceCents("$420,000"), 42000000);
  assert.equal(priceCents("a lot"), null);
});
test("same sale gives the same id (no duplicates)", () => {
  assert.equal(saleSourceId({ cardName: "Charizard  PSA 10", priceText: "$2.4 million" }), saleSourceId({ cardName: "charizard psa 10", priceText: "$2,400,000" }));
});
test("at most 3 sale posts a day", () => {
  assert.equal(underDailyCap(2), true);
  assert.equal(underDailyCap(3), false);
});
import { isRecentSale, mentionsGoldin } from "./saleNewsRules.ts";
test("news results need a recent sale date", () => {
  const now = new Date("2026-11-30T00:00:00Z");
  assert.equal(isRecentSale("November 21, 2026", now), true);
  assert.equal(isRecentSale("2021", now), false);
  assert.equal(isRecentSale(null, now), false);
  assert.equal(isRecentSale("December 2025", new Date("2027-01-05T00:00:00Z")), false);
  assert.equal(isRecentSale("December 2026", new Date("2027-01-05T00:00:00Z")), true);
});
test("only Goldin sales", () => {
  assert.equal(mentionsGoldin("PWCC sold a Charizard"), false);
  assert.equal(mentionsGoldin("Goldin's Fall TCG Elite Auction"), true);
});

import { instagramShortcode } from "./saleNewsRules.ts";
test("instagram post links are recognised; a pasted caption without the price is refused", () => {
  assert.equal(instagramShortcode("https://www.instagram.com/p/DAbc123xyz/?igsh=1"), "DAbc123xyz");
  assert.equal(instagramShortcode("https://instagram.com/goldin/reel/C9zz_-11/"), "C9zz_-11");
  assert.equal(instagramShortcode("https://www.instagram.com/goldin/"), null);
  const caption = "SOLD 🔥 1999 Pokemon Japanese Best Photo Contest Squirtle CGC 9 realized at Goldin";
  assert.equal(verifySale({ cardName: "Best Photo Contest Squirtle", priceText: "$2.44 million" }, caption).ok, false);
});
