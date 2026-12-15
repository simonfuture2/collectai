import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SCANNER_LINKS, RESOURCE_GROUPS, TOP_LINKS, FOOTER_COLUMNS, headerLinks, visibleLinks } from "./siteNav";
import { SCANNER_PAGES } from "./scannerPages";

const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const routes = new Set([...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).concat(SCANNER_PAGES.map((p) => `/${p.slug}`)));
const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

test("header menus never repeat a title or an address", () => {
  const links = headerLinks();
  assert.deepEqual(dupes(links.map((l) => l.label)), []);
  assert.deepEqual(dupes(links.map((l) => l.to)), []);
});
test("footer never repeats a title or an address", () => {
  const links = FOOTER_COLUMNS.flatMap((c) => c.links);
  assert.deepEqual(dupes(links.map((l) => l.label)), []);
  assert.deepEqual(dupes(links.map((l) => l.to)), []);
});
test("every menu and footer link points to a page that exists", () => {
  for (const l of [...headerLinks(), ...FOOTER_COLUMNS.flatMap((c) => c.links)]) assert.ok(routes.has(l.to), `${l.label} → ${l.to}`);
});
test("the blog is a top-level link called Blog", () => {
  assert.deepEqual(TOP_LINKS[0], { label: "Blog", to: "/blog" });
});
test("every scanner page is in the Scanners menu", () => {
  for (const p of SCANNER_PAGES) assert.ok(SCANNER_LINKS.some((l) => l.to === `/${p.slug}`));
});
test("Marketplace is hidden in the Android app only", () => {
  const all = RESOURCE_GROUPS.flatMap((g) => g.links);
  assert.ok(visibleLinks(all, false).some((l) => l.to === "/marketplace"));
  assert.ok(!visibleLinks(all, true).some((l) => l.to === "/marketplace"));
});
