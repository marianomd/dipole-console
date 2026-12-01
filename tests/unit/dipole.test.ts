import {test} from "node:test";
import assert from "node:assert/strict";
import {encode,decode,encodeTuning,decodeTuning,encodeReceive,decodeReceive,encodeSql,decodeSql,encodeMethod,decodeMethod,codeOf,pathOf,backup,restore,identity} from "../../src/lib/dipole.ts";
import {buildCodeplug,readCodeplug,manifest} from "../../src/lib/codeplug.ts";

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
