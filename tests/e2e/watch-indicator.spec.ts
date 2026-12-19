import { test, expect } from "@playwright/test";

test("readback distinguishes zone watch modes and hides paused HF watch", async ({page}) => {
  await page.goto("/?readback-harness");
  await page.waitForFunction(() => "__readback" in window);
  const show = async (code: number, id = "Home") => page.evaluate(t => (window as unknown as {__readback:(t:string)=>Promise<void>}).__readback(t),
    `screen ${id} "Radio" title="Radio"\nbar clock=20:00 battery=80 watch=${code}\nt 8,45,100,16,0,ffff,-,"Radio"\n`);
  const watch = page.locator('[data-readback-screen] [title="Watch"]');
  for (const [code,label] of [[2,"DW"],[3,"TW"],[4,"ZW"],[5,"ZP"],[6,"ZO"]] as const) {
    await show(code); await expect(watch).toHaveText(label);
  }
  for (const id of ["Hf","HfStations"]) { await show(3,id); await expect(watch).toHaveCount(0); }
  await show(0); await expect(watch).toHaveCount(0);
});
