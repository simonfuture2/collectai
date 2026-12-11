import { test } from "node:test";
import assert from "node:assert/strict";
import { BETA_SHOP_OFFER, betaClaimLink, betaShopUntil, isBetaCode } from "./betaShopOffer.ts";

test("offer is 90 days Pro and 100 credits", () => {
  assert.equal(BETA_SHOP_OFFER.pro_days, 90);
  assert.equal(BETA_SHOP_OFFER.credits, 100);
});
test("claim gives 90 days from now", () => {
  const now = new Date("2026-12-11T00:00:00Z");
  assert.equal(betaShopUntil(now, null).toISOString(), "2027-03-11T00:00:00.000Z");
  assert.equal(betaShopUntil(now, "2026-12-20T00:00:00Z").toISOString(), "2027-03-11T00:00:00.000Z");
});
test("claim never shortens a longer beta", () => {
  assert.equal(betaShopUntil(new Date("2026-12-11T00:00:00Z"), "2027-06-01T00:00:00Z").toISOString(), "2027-06-01T00:00:00.000Z");
});
test("claim link carries the normalised code", () => {
  assert.equal(betaClaimLink("https://mycollectai.com/", " ab12cd34 "), "https://mycollectai.com/beta-shops?code=AB12CD34");
  assert.ok(isBetaCode("ab12cd34"));
  assert.ok(!isBetaCode("xyz"));
});
