import {test,expect} from "@playwright/test";

const readback=(data="p0amb",n=4)=>`screen HfStations "HF stations" title="HF"
bar clock=20:00 battery=50
hfrf freq=607000 mode=2 x=175 y=57 w=56 h=23 n=${n} fg=22462 bg=2113 axis=10565 data=${data}
t 8,47,150,33,7,ffff,-,"6.07000" 174,41,16,14,0,aaaa,-,"RF"
hints "OK" "Tune" "V/M" "Radio"
`;

test("HF RF history is drawn over the readback at the LCD coordinates and clears on retune",async({page})=>{
  await page.goto("/?readback-harness");
  await page.waitForFunction(()=>"__readback" in window);
  const show=async(text:string)=>page.evaluate(t=>(window as unknown as {__readback:(t:string)=>Promise<void>}).__readback(t),text);
  await show(readback());
  const graph=page.locator("[data-hf-rf-history]");
  await expect(graph).toBeVisible();
  await expect(graph.locator(".hf-rf-bar")).toHaveCount(56);
  const bounds=await graph.boundingBox(),screen=await page.locator("[data-readback-screen]").boundingBox();
  expect(bounds!.x-screen!.x).toBeCloseTo(175,0);
  expect(bounds!.y-screen!.y).toBeCloseTo(57,0);
  await expect(graph.locator(".hf-rf-bar").nth(54)).toHaveCSS("height","22px");
  await show(readback().replace('screen HfStations "HF stations"','screen Hf "HF mode"').replace('y=57','y=73'));
  const radioBounds=await graph.boundingBox();expect(radioBounds!.y-screen!.y).toBeCloseTo(73,0);
  await show(readback("p",0));
  await expect(graph.locator(".hf-rf-bar").nth(54)).toHaveCSS("height","0px");
  await show('screen Home "Home" title="Home"\nbar battery=50\nt 8,45,100,16,0,ffff,-,"Home"\n');
  await expect(graph).toHaveCount(0);
});
