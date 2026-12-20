import { assertEquals } from "jsr:@std/assert@1";
import { normLanguage, slabRung } from "./ranking.ts";

Deno.test("slab grade maps to its ladder rung", () => {
  assertEquals(slabRung({ company: "PSA", grade: 10 }), "psa10");
  assertEquals(slabRung({ company: "PSA", grade: "9" }), "grade9");
  assertEquals(slabRung({ company: "BGS", grade: 10 }), "bgs10");
  assertEquals(slabRung({ company: "TAG", grade: 10 }), "tag10");
  assertEquals(slabRung(null), null);
});

Deno.test("language names are normalised", () => {
  assertEquals(normLanguage("Japanese"), "japanese");
  assertEquals(normLanguage("ko"), "korean");
  assertEquals(normLanguage("EN"), "english");
  assertEquals(normLanguage(""), null);
});
