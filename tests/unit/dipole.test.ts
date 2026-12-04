import {test} from "node:test";
import assert from "node:assert/strict";
import {encode,decode,encodeTuning,decodeTuning,encodeReceive,decodeReceive,encodeHfScope,decodeHfScope,encodeZoneAfterRx,decodeZoneAfterRx,encodeScopeAudio,decodeScopeAudio,encodeSql,decodeSql,encodeMethod,decodeMethod,codeOf,pathOf,backup,restore,identity} from "../../src/lib/dipole.ts";
import {buildCodeplug,readCodeplug,manifest} from "../../src/lib/codeplug.ts";

test("scope Listen audio choices roundtrip in version9 backups and codeplugs",async()=>{
 for(const scopeSql of [false,true]){
  const s={watch:4,shortcuts:Array(10).fill(0),scopeSql,zoneStay:false};
  assert.equal(decodeScopeAudio(encodeScopeAudio(scopeSql)),scopeSql);
  assert.deepEqual(restore(backup(s)),s);
  assert.equal(JSON.parse(backup(s)).version,9);
  const parts={dipole:backup(s)},m=manifest(parts,{},"development");
  const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
  assert.deepEqual(restore(round.parts.dipole!),s);
 }
 assert.equal(restore(backup({watch:4,shortcuts:Array(10).fill(0),zoneStay:true})).scopeSql,undefined);
 assert.deepEqual(restore(backup({watch:0,shortcuts:Array(10).fill(0),scopeSql:false})),{watch:0,shortcuts:Array(10).fill(0),scopeSql:false});
 for(const value of [undefined,null,0,1,"Open"])assert.throws(()=>encodeScopeAudio(value as never));
 for(const bytes of [[68,80,71,49,2],[68,80,71,50,1],[68,80,71,49],[68,80,71,49,1,0]])assert.throws(()=>decodeScopeAudio(new Uint8Array(bytes)));
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:9,watch:4,shortcuts:Array(10).fill(0)})));
});

test("Zone after RX preserves Stay and Return in version8 backups and codeplugs",async()=>{
 for(const zoneStay of [false,true]){
  const s={watch:4,shortcuts:Array(10).fill(0),zoneStay,hfScope:{reserved:Array(7).fill(0),bars:60,stepKhz:10,settleMs:20}};
  assert.equal(decodeZoneAfterRx(encodeZoneAfterRx(zoneStay)),zoneStay);
  assert.deepEqual(restore(backup(s)),s);
  assert.equal(JSON.parse(backup(s)).version,8);
  const parts={dipole:backup(s)},m=manifest(parts,{},"development");
  const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
  assert.deepEqual(restore(round.parts.dipole!),s);
 }
 assert.equal(restore(backup({watch:4,shortcuts:Array(10).fill(0)})).zoneStay,undefined);
 for(const value of [undefined,null,0,1,"Stay"])assert.throws(()=>encodeZoneAfterRx(value as never));
 for(const bytes of [[68,80,90,49,2],[68,80,90,50,1],[68,80,90,49],[68,80,90,49,1,0]])assert.throws(()=>decodeZoneAfterRx(new Uint8Array(bytes)));
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:8,watch:4,shortcuts:Array(10).fill(0)})));
});

test("HF scope preserves reserved bytes and travels in version7 backups",async()=>{
 const hfScope={reserved:[0,1,2,0,60,0,4],bars:30,stepKhz:5,settleMs:20};
 const s={watch:4,shortcuts:Array(10).fill(0),receive:{powerLine:true,amFast:false},hfScope};
 const b=encodeHfScope(hfScope);
 assert.equal(b.length,16);assert.deepEqual(decodeHfScope(b),hfScope);
 assert.deepEqual(Array.from(b),[68,80,69,49,0,1,2,0,60,0,4,30,244,1,20,0]);
 assert.equal(JSON.parse(backup(s)).version,7);assert.deepEqual(restore(backup(s)),s);
 const parts={dipole:backup(s)},m=manifest(parts,{},"1.0.0");
 const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
 assert.deepEqual(restore(round.parts.dipole!),s);
 for(const key of ["bars","stepKhz","settleMs"])assert.throws(()=>encodeHfScope({...hfScope,[key]:NaN}));
 for(const reserved of [[],[256,0,0,0,0,0,0],[NaN,0,0,0,0,0,0]])assert.throws(()=>encodeHfScope({...hfScope,reserved}));
 assert.throws(()=>decodeHfScope(b.subarray(0,15)));
 assert.throws(()=>encodeHfScope({...hfScope,stepKhz:1.5}));
 assert.equal(restore(backup({watch:0,shortcuts:Array(10).fill(0)})).hfScope,undefined);
});
test("legacy version6 scope imports its entire reserved prefix",()=>{
 const legacy={format:"dipole-custom-settings",version:6,watch:4,shortcuts:Array(10).fill(0),experiments:{txModes:[0,1,2,0],txDepth:60,txSpan:1024,hfBars:60,hfStepKhz:10,hfSettleMs:25}};
 const imported=restore(JSON.stringify(legacy));
 assert.deepEqual(imported.hfScope,{reserved:[0,1,2,0,60,0,4],bars:60,stepKhz:10,settleMs:25});
 assert.equal("experiments" in imported,false);
 assert.deepEqual(restore(backup(imported)),imported);
 assert.throws(()=>restore(JSON.stringify({...legacy,experiments:null})));
 assert.throws(()=>restore(JSON.stringify({...legacy,version:7})));
});

test("receive preferences survive codeplug export without changing legacy custom records",async()=>{
 const legacy={watch:4,shortcuts:Array(10).fill(0)};
 const s={...legacy,receive:{powerLine:true,amFast:true},method:2};
 assert.deepEqual(decodeReceive(encodeReceive(s.receive)),s.receive);
 assert.deepEqual(encode(s),encode(legacy));
 assert.deepEqual(restore(backup(s)),s);
 assert.deepEqual(restore(backup(legacy)),legacy);
 const parts={dipole:backup(s)},m=manifest(parts,{},"1.0.0");
 const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
 assert.deepEqual(restore(round.parts.dipole!),s);
 assert.throws(()=>decodeReceive(new Uint8Array([68,80,82,49,1,2])));
 assert.throws(()=>encodeReceive({powerLine:1,amFast:false} as never));
});
test("custom LP and Watch survive a Dipole codeplug round trip",async()=>{
 const s={watch:4,shortcuts:Array(10).fill(0)};s.shortcuts[8]=codeOf("0 3 3");
 assert.equal(pathOf(s.shortcuts[8]),"033");assert.equal(codeOf("1"),0x2010);
 assert.deepEqual(decode(encode(s)),s);
 const parts={dipole:backup(s)},m=manifest(parts,{},"1.0.0-beta1");
 const back=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
 assert.equal(back.manifest.format,"dipole-codeplug");assert.deepEqual(restore(back.parts.dipole!),s);
});
test("unknown schemas and malformed settings are refused before write",()=>{
 assert.throws(()=>decode(new Uint8Array(25)));assert.throws(()=>encode({watch:5,shortcuts:Array(10).fill(0)}));
 assert.throws(()=>encode({watch:0,shortcuts:[65535,...Array(9).fill(0)]}));
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:5,watch:0,shortcuts:Array(10).fill(0)})));
 assert.throws(()=>codeOf("03333"));assert.throws(()=>identity(new Uint8Array([68,80,73,49,99])));
});

test("saved tuning intervals round trip and retain old custom-record bytes",async()=>{
 const legacy={watch:4,shortcuts:Array(10).fill(0)};
 const s={...legacy,tuning:{hfRepeatMs:30,amDwellMs:20}};
 assert.deepEqual(encode(s),encode(legacy));
 assert.deepEqual(decodeTuning(encodeTuning(s.tuning)),s.tuning);
 assert.deepEqual(restore(backup(s)),s);
 assert.deepEqual(restore(backup(legacy)),legacy);
 const parts={dipole:backup(s)},m=manifest(parts,{},"1.0.0-beta3");
 const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
 assert.deepEqual(restore(round.parts.dipole!),s);
 for(const hfRepeatMs of [0,29,31,1001,30.5])assert.throws(()=>encodeTuning({hfRepeatMs,amDwellMs:50}));
 for(const amDwellMs of [0,9,11,201])assert.throws(()=>encodeTuning({hfRepeatMs:150,amDwellMs}));
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:2,...legacy})));
});

test("adaptive policy validates whole records and travels with codeplug backups",async()=>{
 const sql={profile:1,marginDb:3,stepDb:1,rssiHystDb:3,noiseOpen:34,noiseClose:44,ceiling:60,learnNoise:50,settleMs:20,openMs:50,closeMs:40,minOpenMs:0,learnMs:1000};
 const s={watch:4,shortcuts:Array(10).fill(0),sql};
 assert.equal(encodeSql(sql).length,22);assert.deepEqual(decodeSql(encodeSql(sql)),sql);
 assert.deepEqual(restore(backup(s)),s);assert.equal(JSON.parse(backup(s)).version,3);
 const parts={dipole:backup(s)},m=manifest(parts,{},"1.0.0-beta5");
 const round=await readCodeplug(new Uint8Array(await(await buildCodeplug(parts,m)).arrayBuffer()));
 assert.deepEqual(restore(round.parts.dipole!),s);
 for(const change of [{noiseOpen:44},{noiseClose:61},{learnNoise:43},{openMs:15},{profile:2},{settleMs:NaN}])assert.throws(()=>encodeSql({...sql,...change}));
 assert.throws(()=>decodeSql(encodeSql(sql).subarray(0,21)));
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:3,watch:0,shortcuts:s.shortcuts})));
});

test("one squelch method and existing shortcut identities round trip",()=>{
 for(const method of [0,1,2])assert.equal(decodeMethod(encodeMethod(method)),method);
 assert.throws(()=>encodeMethod(3));assert.throws(()=>decodeMethod(new Uint8Array([68,80,77,49])));
 for(const [old,path] of [["0172","0952"],["0182","09582"],["0194","09594"]]) {
  assert.equal(pathOf(codeOf(old)),path);assert.equal(pathOf(codeOf(path)),path);
 }
 const s={watch:4,shortcuts:Array(10).fill(0),method:2};assert.deepEqual(restore(backup(s)),s);
 assert.equal(JSON.parse(backup(s)).version,4);
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:4,watch:0,shortcuts:s.shortcuts})));
});
