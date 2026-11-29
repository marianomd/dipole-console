import {test} from "node:test";
import assert from "node:assert/strict";
import {dataAgain, WRITE_FAILED} from "../../src/lib/linkbits.ts";

test("dataAgain: busy and a failed flash write are sent again; other refusals aren't", () => {
  const t = (s: string) => new TextEncoder().encode(s);
  assert.equal(dataAgain(7, t("")), 20);
  assert.equal(dataAgain(9, t(WRITE_FAILED)), 100);
  assert.equal(dataAgain(9, t("layout: this firmware stores layout 3")), null);
  assert.equal(dataAgain(4, t("")), null);
  assert.equal(dataAgain(0, t("")), null);
});
