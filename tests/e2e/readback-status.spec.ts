import {test, expect} from "@playwright/test";

const header=(watch=6, rate="scan_rate=20", screen="Home", extra="")=>
  `screen ${screen} "${screen}" title=""\nstate dark=1 mode=vfo theme=0\n`+
  `bar lock=0 scan=1 watch=${watch} inbox=2 alert=0 gps=fix bt_on=1 bt=1 battery=85 low=0 cutoff=0 dry=1 ${rate} clock=21:48 utc=0 call="" ${extra}\n`;

async function draw(page: import("@playwright/test").Page, text: string) {
  await page.evaluate(t=>(window as unknown as {__readback:(s:string)=>Promise<void>}).__readback(t),text);
  await page.evaluate(()=>document.fonts.ready);
}

test.beforeEach(async({page})=>{
  await page.goto("/?readback-harness");
  await page.waitForFunction(()=>"__readback" in window);
});

test("watch and scan speed fit left of the centred clock without wrapping",async({page},info)=>{
  await draw(page,header());
  await expect(page.getByTitle("Watch",{exact:true})).toHaveText("ZO");
  await expect(page.getByLabel("Scan speed",{exact:true})).toHaveText("20f/s");
  const geometry=await page.evaluate(()=>{
    const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect().toJSON();
    return {screen:box("[data-readback-screen]"),bar:box(".sbar"),clock:box(".clock"),
      watch:box('[title="Watch"]'),rate:box(".scan-rate"),icons:box(".icons"),battery:box(".batt")};
  });
  expect(geometry.bar.height).toBe(20);
  expect(geometry.watch.right).toBeLessThan(geometry.rate.x);
  expect(geometry.rate.right).toBeLessThanOrEqual(geometry.clock.x);
  expect(Math.abs(geometry.clock.x+geometry.clock.width/2-(geometry.screen.x+120))).toBeLessThanOrEqual(1);
  expect(geometry.icons.x).toBeGreaterThanOrEqual(geometry.clock.right);
  expect(geometry.icons.height).toBeLessThanOrEqual(20);
  expect(geometry.battery.right+3).toBeLessThanOrEqual(geometry.screen.right-4);
  await page.locator("[data-readback-screen]").screenshot({path:info.outputPath("zone-watch-rate.png")});
});

test("live status updates distinguish every watch mode and clear a stopped counter",async({page})=>{
  for (const [code,label] of [[2,"DW"],[3,"TW"],[4,"ZW"],[5,"ZP"],[6,"ZO"]] as const) {
    await draw(page,header(code,"scan_rate=33"));
    await expect(page.getByTitle("Watch",{exact:true})).toHaveText(label);
    await expect(page.getByLabel("Scan speed",{exact:true})).toHaveText("33f/s");
  }
  await draw(page,header(0,"","Home").replace("scan=1","scan=0"));
  await expect(page.getByTitle("Watch",{exact:true})).toHaveCount(0);
  await expect(page.getByLabel("Scan speed",{exact:true})).toHaveCount(0);
  await expect(page.locator(".clock")).toHaveText("21:48");
});

test("dedicated scanning shows its speed without filling the cleared title",async({page})=>{
  await draw(page,header(0,"scan_rate=0","Scan"));
  await expect(page.getByLabel("Scan speed",{exact:true})).toHaveText("0f/s");
  await expect(page.getByTitle("Scanning",{exact:true})).toHaveText("SCN");
  await expect(page.locator(".sbar .title")).toHaveCount(0);
  await expect(page.locator(".clock")).toHaveText("21:48");
});
