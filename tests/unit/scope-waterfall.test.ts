import {test} from "node:test";
import assert from "node:assert/strict";
import {ScopeWaterfall} from "../../src/lib/scope-waterfall.ts";
import type {Ui} from "../../src/lib/core.ts";

function frame(seq:number,n=60,hf=0,centre=14720000):Ui {
 const samples=Array(n).fill(0x1111);samples[3]=0xffff;
 const other=Array.from({length:Math.ceil(n/40)},(_,i)=>({kind:"scopewf",args:[],kv:{seq,n,hf,centre,step:2500,start:i*40,data:"c"+samples.slice(i*40,i*40+40).map(v=>v.toString(16).padStart(4,"0")).join("")}}));
 return {screen:{id:"Scope",name:"Scope",title:"Scope"},other} as Ui;
}
test("BK and HF scroll downward, deduplicate readbacks, wrap counters and retain 26 rows",()=>{
 for(const hf of [0,1])for(const n of [30,60,120]){
  const h=new ScopeWaterfall(),first=h.update(frame(254,n,hf))[0];
  assert.equal(first[0],0x1111);assert.equal(first[3],0xffff);
  assert.equal(h.update(frame(254,n,hf)).length,1);
  assert.equal(h.update(frame(255,n,hf))[1],first);
  assert.equal(h.update(frame(0,n,hf))[2],first);
  for(let seq=1;seq<35;seq++)h.update(frame(seq,n,hf));
  assert.equal(h.update(frame(35,n,hf)).length,26);
  assert.equal(h.update(frame(36,n,hf,14722500)).length,26,"retuning retains chronological history");
 }
});
test("retuning preserves old rows, new signals move sideways, and gaps wait for a radio snapshot",()=>{
 const h=new ScopeWaterfall(),a=frame(1),first=h.update(a)[0];
 assert.equal(h.update({...a,other:[]}).length,1);
 assert.equal(h.update(frame(1,60,0,14722500)).length,1,"same counter does not append projected data");
 const next=frame(2,60,0,14722500);const raw=String(next.other[0].kv.data);
 next.other[0].kv.data="c"+raw.slice(1+4)+"1111";
 const rows=h.update(next);assert.equal(rows[1],first);assert.equal(rows[1][3],0xffff);assert.equal(rows[0][2],0xffff);
 assert.equal(h.update({...next,other:[{kind:"scopewf",args:[],kv:{off:1}}]}).length,0);
 assert.equal(h.update(frame(3)).length,1);
});
test("incomplete or mixed paged BLE samples never become a row; leaving clears history",()=>{
 const h=new ScopeWaterfall();h.update(frame(1));
 const partial=frame(2);partial.other.pop();assert.equal(h.update(partial).length,1);
 const mixed=frame(3);mixed.other[1].kv.seq=2;assert.equal(h.update(mixed).length,1);
 assert.equal(h.update({screen:{id:"Home"},other:[]} as unknown as Ui).length,0);
 assert.equal(h.update(frame(4)).length,1);
});
