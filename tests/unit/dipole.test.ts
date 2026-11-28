import {test} from "node:test";
import assert from "node:assert/strict";
import {encode,decode,codeOf,pathOf,backup,restore,identity} from "../../src/lib/dipole.ts";
import {buildCodeplug,readCodeplug,manifest} from "../../src/lib/codeplug.ts";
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
 assert.throws(()=>restore(JSON.stringify({format:"dipole-custom-settings",version:2,watch:0,shortcuts:Array(10).fill(0)})));
 assert.throws(()=>codeOf("03333"));assert.throws(()=>identity(new Uint8Array([68,80,73,49,99])));
});
