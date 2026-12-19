import { test } from "node:test";
import assert from "node:assert/strict";
import { loadListenWorklet, WORKLET } from "../../src/lib/listen-worklet.ts";
test("the offline player loads a self-contained data module", async () => {
  let seen = "";
  await loadListenWorklet({ addModule: async (url) => { seen = String(url); } }, "file:");
  assert.ok(seen.startsWith("data:text/javascript;charset=utf-8,"));
  assert.equal(decodeURIComponent(seen.split(",")[1]), WORKLET);
});
test("HTTPS module object URLs are released even if the browser rejects loading", async () => {
  let seen = "";
  await assert.rejects(loadListenWorklet({ addModule: async (url) => { seen = String(url); throw new Error("blocked"); } }, "https:"), /blocked/);
  assert.ok(seen.startsWith("blob:"));
  await assert.rejects(fetch(seen));
});
