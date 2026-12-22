import { assertEquals } from "jsr:@std/assert@1";
import { LADDER_KEYS, normalizeLadder } from "./pricecharting.ts";

Deno.test("normalizeLadder maps API keys to grades in dollars", () => {
  const l = normalizeLadder({
    "loose-price": 1234, "condition-9-price": 100, "condition-16-price": 600,
    "cib-price": 700, "new-price": 800, "graded-price": 900, "box-only-price": 950,
    "manual-only-price": 10000, "bgs-10-price": 12000, "condition-17-price": 9000,
    "condition-18-price": 8000, "condition-19-price": 15000, "condition-20-price": 20000,
    "condition-21-price": 7000, "condition-22-price": 6000,
  });
  assertEquals(l.ungraded, 12.34);
  assertEquals(l.grade1, 1);
  assertEquals(l.grade6, 6);
  assertEquals(l.grade7, 7);
  assertEquals(l.grade9_5, 9.5);
  assertEquals(l.psa10, 100);
  assertEquals(l.bgs10, 120);
  assertEquals(l.cgc10_pristine, 150);
  assertEquals(l.bgs10_black, 200);
  assertEquals(l.tag10, 70);
  assertEquals(l.ace10, 60);
});

Deno.test("normalizeLadder reads catalog columns and omits missing values", () => {
  const l = normalizeLadder({ loose_price: 500, condition_13_price: 300, bgs_10_price: 0, new_price: null });
  assertEquals(l, { ungraded: 5, grade3: 3 });
});

Deno.test("every graded price field follows PriceCharting's documented keys", () => {
  assertEquals(LADDER_KEYS, {
    ungraded: "loose-price",
    grade1: "condition-9-price", grade2: "condition-10-price", grade3: "condition-13-price",
    grade4: "condition-14-price", grade5: "condition-15-price", grade6: "condition-16-price",
    grade7: "cib-price", grade8: "new-price", grade9: "graded-price", grade9_5: "box-only-price",
    psa10: "manual-only-price", bgs10: "bgs-10-price", cgc10: "condition-17-price", sgc10: "condition-18-price",
    cgc10_pristine: "condition-19-price", bgs10_black: "condition-20-price", tag10: "condition-21-price", ace10: "condition-22-price",
  });
  const l = normalizeLadder({ "condition-9-price": 100, condition_16_price: 600, "condition-20-price": 900000, condition_22_price: 5000 });
  assertEquals(l, { grade1: 1, grade6: 6, bgs10_black: 9000, ace10: 50 });
});
