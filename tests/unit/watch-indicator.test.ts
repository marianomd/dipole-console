import { test } from "node:test";
import assert from "node:assert/strict";
import { watchIndicator } from "../../src/lib/watch-indicator.ts";
import type { Ui } from "../../src/lib/core.ts";
const ui = (watch: number, id = "Home") => ({ bar: { watch }, screen: { id }, state: {} }) as Ui;
test("watch codes match all native slot, zone and paused indicators", () => {
  for (const [code, label] of [[0,""],[1,""],[2,"DW"],[3,"TW"],[4,"ZW"],[5,"ZP"],[6,"ZO"],[7,""]] as const)
    assert.equal(watchIndicator(ui(code)), label);
});
test("HF pauses watch, including older readback with a saved watch mode", () => {
  for (const id of ["Hf", "HfStations"]) for (const code of [2,3,4,5,6])
    assert.equal(watchIndicator(ui(code, id)), "");
  assert.equal(watchIndicator({ ...ui(3), state: { mode: "hf" } } as Ui), "");
});
