// A write is successful only after its readback matches. A radio reporting fewer channels (or a read missing
// records) must not replace the user's complete table. The in-memory demo is the only radio used here.
import { test, expect, type Page } from "@playwright/test";

async function prepare(page: Page) {
  await page.goto("/?demo#/channels");
  await page.waitForFunction(() => !!(window as any).ferrite?.channels.base);
  await page.evaluate(() => {
    const { channels, radio } = (window as any).ferrite;
    // DemoRadio has no STATE answer, so it has no scans to stop.
    radio.connectedLink.stopScans = async () => {};
    const seed = JSON.parse(JSON.stringify(channels.table));
    channels.table = {
      zones: seed.zones.slice(0, 5).map((z: any, i: number) => ({ ...z, number: i + 1, name: `Zone ${i + 1}` })),
      channels: Array.from({ length: 222 }, (_, i) => ({ ...seed.channels[0], number: i + 1, name: `Channel ${i + 1}`, zone: i < 49 ? 0 : i < 70 ? 1 : i < 195 ? 2 : i < 209 ? 3 : 4 })),
    };
  });
  await page.evaluate(() => (window as any).ferrite.channels.startWrite());
  expect(await page.evaluate(() => (window as any).ferrite.channels.write?.step)).toBe("review");
  expect(await page.evaluate(() => (window as any).ferrite.channels.write.plan.problems)).toEqual([]);
}

test("222 channels keep all five zones after a verified write", async ({ page }) => {
  await prepare(page);
  await page.evaluate(() => (window as any).ferrite.channels.commitWrite());
  expect(await page.evaluate(() => {
    const c = (window as any).ferrite.channels;
    return { verified: c.write.verified, error: c.write.error, count: c.table.channels.length, zones: c.table.zones.map((_: any, i: number) => c.table.channels.filter((ch: any) => ch.zone === i).length), pending: c.pending };
  })).toEqual({ verified: true, error: "", count: 222, zones: [49, 21, 125, 14, 13], pending: 0 });
  await expect(page.getByRole("dialog")).toContainText("Read back: the radio holds the table.");
});

test("a different readback keeps the complete table and leaves changes pending", async ({ page }) => {
  await prepare(page);
  await page.evaluate(() => {
    const link = (window as any).ferrite.radio.connectedLink;
    const info = link.info.bind(link), readMany = link.readMany.bind(link);
    link.info = async () => ({ ...await info(), channels: 112 });
    link.readMany = async (what: number, ...args: any[]) => {
      const records = await readMany(what, ...args);
      return what === 2 ? new Map([...records].slice(0, 112)) : records;
    };
  });
  await page.evaluate(() => (window as any).ferrite.channels.commitWrite());
  expect(await page.evaluate(() => {
    const c = (window as any).ferrite.channels;
    return { verified: c.write.verified, error: c.write.error, count: c.table.channels.length, base: c.base.channels.length, pending: c.pending, source: c.source };
  })).toMatchObject({ verified: false, error: "", count: 222, base: 112, pending: 110, source: expect.stringContaining("Write not verified") });
  await expect(page.getByRole("dialog")).toContainText("The table keeps your edits.");
  expect(await page.evaluate(() => (window as any).ferrite.debugLines().filter((l: string) => l.includes("read back DIFFERS")).at(-1))).toContain("110 channels");
});

test("an incomplete read cannot become a backup or replace the table", async ({ page }) => {
  await prepare(page);
  await page.evaluate(() => {
    const { channels, radio } = (window as any).ferrite;
    channels.closeWrite();
    const link = radio.connectedLink, info = link.info.bind(link), readMany = link.readMany.bind(link);
    link.info = async () => ({ ...await info(), channels: 222 });
    link.readMany = async (what: number, ...args: any[]) => {
      const records = await readMany(what, ...args);
      return what === 2 ? new Map([...records].slice(0, 12)) : records;
    };
  });
  await page.evaluate(() => (window as any).ferrite.channels.startWrite());
  expect(await page.evaluate(() => {
    const c = (window as any).ferrite.channels;
    return { step: c.write, count: c.table.channels.length, base: c.base.channels.length, error: c.error };
  })).toMatchObject({ step: null, count: 222, base: 22, error: expect.stringContaining("Incomplete channel read: received 12 of 222") });
});
