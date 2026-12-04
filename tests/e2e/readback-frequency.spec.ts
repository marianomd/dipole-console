import {test,expect} from "@playwright/test";

test("frequency digits use the radio font and refit after it loads",async({page},testInfo)=>{
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  let requested!:()=>void;
  const fontRequest=new Promise<void>(resolve=>{requested=resolve;});
  await page.route(/FerriteMonoTight-Bold.*\.woff2/,async route=>{
    requested();
    await gate;
    await route.continue();
  });
  await page.goto("/?readback-harness",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>"__readback" in window);
  await page.evaluate(()=>{document.documentElement.dataset.theme="dark";});
  await page.evaluate(t=>(window as unknown as {__readback:(t:string)=>Promise<void>}).__readback(t),
    'screen HfStations "HF stations" title="HF"\nstate dark=1\nbar clock=20:00 battery=90\n'+
    't 8,57,67,22,7,ffff,-,"6.075" 79,65,18,14,5,aaaa,-,"00"\n');
  await fontRequest;
  release();
  await page.evaluate(()=>document.fonts.ready);
  const big=page.locator(".items .tx").filter({hasText:"6.075"});
  const hz=page.locator(".items .tx").filter({hasText:/^00$/});
  await expect.poll(async()=>Math.round((await big.boundingBox())!.width)).toBe(67);
  await expect(hz).toHaveCSS("transform","none");
  const metrics=await page.evaluate(()=>{
    const texts=[...document.querySelectorAll<HTMLElement>(".items .tx")];
    const ctx=document.createElement("canvas").getContext("2d")!;
    const ink=texts.map(el=>{
      const css=getComputedStyle(el);
      ctx.font=css.font;
      const m=ctx.measureText(el.textContent!);
      const leading=(parseFloat(css.lineHeight)-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;
      return {bottom:el.offsetTop+leading+m.fontBoundingBoxAscent+m.actualBoundingBoxDescent,
        width:m.width};
    });
    return {ink,loaded:[...document.fonts].some(f=>f.family.replaceAll('"','')==="Dipole Mono Tight"&&f.status==="loaded")};
  });
  expect(metrics.loaded).toBe(true);
  expect(Math.abs(metrics.ink[0].bottom-metrics.ink[1].bottom)).toBeLessThanOrEqual(1);
  // The browser keeps fractional advances; the firmware rounds each glyph to whole pixels.
  expect(metrics.ink[0].width).toBeLessThanOrEqual(70);
  expect(metrics.ink[1].width).toBeLessThanOrEqual(19);
  const b=await big.boundingBox(),h=await hz.boundingBox();
  expect(h!.x-(b!.x+b!.width)).toBeGreaterThanOrEqual(3);
  await page.locator("[data-readback-screen]").screenshot({path:testInfo.outputPath("hf-frequency.png")});
});
