import { test } from "node:test";
import assert from "node:assert/strict";
import { SCANNER_PAGES, scannerSignupUrl, scannerSigninUrl } from "./scannerPages";

test("scanner page slugs are unique", () => {
  const s = SCANNER_PAGES.map((p) => p.slug);
  assert.equal(new Set(s).size, s.length);
});
test("sign-up and sign-in send people to the price scan", () => {
  const up = new URL(scannerSignupUrl(), "https://x.test");
  assert.equal(up.pathname, "/auth"); assert.equal(up.searchParams.get("mode"), "signup");
  assert.equal(up.searchParams.get("next"), "/scan?mode=price");
  assert.equal(new URL(scannerSigninUrl(), "https://x.test").searchParams.get("next"), "/scan?mode=price");
});
