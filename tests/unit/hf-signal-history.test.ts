import {test} from "node:test";
import assert from "node:assert/strict";
import {hfSignalHistory} from "../../src/lib/hf-signal-history.ts";
import type {Ui} from "../../src/lib/core.ts";

function frame():Ui {
  return {screen:{id:"HfStations",name:"HF stations",title:"HF"},other:[
    {kind:"hfrf",args:[],kv:{freq:607000,mode:2,x:175,y:57,w:56,h:23,n:4,fg:0x57be,bg:0x0841,axis:0x2945,data:"p0amb"}},
    {kind:"hf",args:[],kv:{freq:"6.07000",mode:"AM"}},
  ]} as Ui;
}

test("RF history preserves the radio's exact columns, right alignment, geometry and palette",()=>{
  const h=hfSignalHistory(frame())!;
  assert.deepEqual(h.columns.slice(-4),[0,10,22,11]);
  assert.equal(h.columns.length,56);
  assert.ok(h.columns.slice(0,52).every(v=>v===0));
  assert.deepEqual([h.x,h.y,h.w,h.h,h.fg,h.bg,h.axis],[175,57,56,23,0x57be,0x0841,0x2945]);
});
test("retuning, leaving HF stations and older firmware cannot retain a stale graph",()=>{
  const u=frame();u.other[1].kv.freq="6.09000";assert.equal(hfSignalHistory(u),null);
  const v=frame();v.other[1].kv.mode="USB";assert.equal(hfSignalHistory(v),null);
  const cleared=frame();Object.assign(cleared.other[0].kv,{n:0,data:"p"});
  assert.ok(hfSignalHistory(cleared)!.columns.every(v=>v===0));
  const old=frame();old.other.shift();assert.equal(hfSignalHistory(old),null);
  assert.equal(hfSignalHistory({...frame(),screen:{id:"Home"}} as Ui),null);
});
test("incomplete, malformed and out-of-screen snapshots are rejected",()=>{
  for(const patch of [{n:57},{data:"p000"},{data:"p0azb"},{x:239},{y:299},{fg:65536},{n:NaN},{mode:9}]){
    const u=frame();Object.assign(u.other[0].kv,patch);assert.equal(hfSignalHistory(u),null,JSON.stringify(patch));
  }
});

test("the Radio HF view uses the same RF samples at its own LCD position",()=>{
  const u=frame();u.screen!.id="Hf";u.other[0].kv.y=73;
  const h=hfSignalHistory(u)!;assert.equal(h.y,73);assert.deepEqual(h.columns.slice(-4),[0,10,22,11]);
});
